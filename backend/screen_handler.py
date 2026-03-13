"""
Screen share handler — real-time screen + voice via Gemini Live API.
Follows the reference implementation: async with + send/receive tasks.
"""

import json
import base64
import asyncio
from pathlib import Path

import websockets
from google.genai import types

from config import client, GEMINI_LIVE_MODEL
from logger import get_logger

logger = get_logger("screen")

# Silent PCM audio (0.5s of silence at 16kHz 16-bit mono) — used as keepalive
SILENCE_PCM = b"\x00\x00" * 8000
KEEPALIVE_INTERVAL = 5  # seconds

# ── Session handle persistence (like reference implementation) ──
HANDLES_FILE = Path(__file__).parent / "session_handles.json"


def _load_session_handle() -> str | None:
    """Load the previous Gemini Live session handle from disk."""
    try:
        with open(HANDLES_FILE) as f:
            data = json.load(f)
            handle = data.get("screen_share")
            if handle:
                logger.info("Loaded previous session handle: %s...", handle[:20])
            return handle
    except (FileNotFoundError, json.JSONDecodeError):
        return None


def _save_session_handle(handle: str) -> None:
    """Save the Gemini Live session handle to disk for resumption."""
    try:
        with open(HANDLES_FILE) as f:
            data = json.load(f)
    except (FileNotFoundError, json.JSONDecodeError):
        data = {}
    data["screen_share"] = handle
    with open(HANDLES_FILE, "w") as f:
        json.dump(data, f)
    logger.info("Saved session handle: %s...", handle[:20])


async def handle_session(websocket, sid: str) -> None:
    """Full screen share session lifecycle."""
    logger.info("[%s] Starting screen share session", sid)

    # Load previous session handle for resumption (like reference)
    previous_handle = _load_session_handle()

    config = types.LiveConnectConfig(
        response_modalities=["AUDIO"],
        speech_config=types.SpeechConfig(
            voice_config=types.VoiceConfig(
                prebuilt_voice_config=types.PrebuiltVoiceConfig(voice_name="Kore")
            ),
            language_code="en-US",
        ),
        system_instruction="You are a helpful AI assistant with real-time visual access to the user's screen. You are receiving live screen frames as video input — you CAN see what is on the user's screen right now. When the user asks what you see, describe the actual content of the screen frames you are receiving. Respond conversationally via voice.",
        session_resumption=types.SessionResumptionConfig(
            handle=previous_handle,
        ),
        context_window_compression=types.ContextWindowCompressionConfig(
            sliding_window=types.SlidingWindow(),
        ),
        input_audio_transcription=types.AudioTranscriptionConfig(),
        output_audio_transcription=types.AudioTranscriptionConfig(),
    )
    logger.info("[%s] Session resumption configured (previous handle: %s)",
                sid, "yes" if previous_handle else "no")

    try:
        async with client.aio.live.connect(model=GEMINI_LIVE_MODEL, config=config) as session:
            logger.info("[%s] Connected to Gemini Live", sid)

            last_activity = asyncio.get_event_loop().time()
            session_alive = True

            async def keepalive():
                """Send silent audio to prevent Gemini deadline timeout."""
                nonlocal last_activity
                try:
                    while session_alive:
                        await asyncio.sleep(KEEPALIVE_INTERVAL)
                        elapsed = asyncio.get_event_loop().time() - last_activity
                        if elapsed >= KEEPALIVE_INTERVAL:
                            await session.send_realtime_input(
                                media=types.Blob(
                                    data=SILENCE_PCM,
                                    mime_type="audio/pcm;rate=16000",
                                )
                            )
                            logger.debug("[%s] Sent keepalive silence", sid)
                except Exception as e:
                    if session_alive:
                        logger.debug("[%s] Keepalive stopped: %s", sid, e)

            async def send_to_gemini():
                """Forward client messages to Gemini."""
                nonlocal last_activity
                try:
                    async for message in websocket:
                        try:
                            data = json.loads(message)
                            last_activity = asyncio.get_event_loop().time()

                            if "realtime_input" in data:
                                for chunk in data["realtime_input"]["media_chunks"]:
                                    mime = chunk["mime_type"]
                                    raw = base64.b64decode(chunk["data"])
                                    if "audio" in mime:
                                        await session.send_realtime_input(
                                            media=types.Blob(data=raw, mime_type="audio/pcm;rate=16000")
                                        )
                                    else:
                                        logger.debug("[%s] Sending video frame: %s, %d bytes", sid, mime, len(raw))
                                        await session.send_realtime_input(
                                            media=types.Blob(data=raw, mime_type=mime)
                                        )

                            elif "text" in data:
                                await session.send_client_content(
                                    turns=types.Content(
                                        role="user",
                                        parts=[types.Part(text=data["text"])],
                                    )
                                )

                        except Exception as e:
                            logger.error("[%s] Error sending to Gemini: %s", sid, e)

                    logger.info("[%s] Client disconnected (send)", sid)
                except Exception as e:
                    logger.error("[%s] Send task error: %s", sid, e)

            async def receive_from_gemini():
                """Forward Gemini responses to client."""
                # Accumulate text so frontend always gets the FULL response
                gemini_text = ""
                user_text = ""

                try:
                    # while True is critical — session.receive() ends after
                    # each turn, so we must restart it to keep listening
                    while True:
                        try:
                            logger.debug("[%s] Waiting for Gemini response...", sid)
                            async for response in session.receive():

                                # Interruption — reset accumulated text
                                if (response.server_content
                                        and hasattr(response.server_content, "interrupted")
                                        and response.server_content.interrupted is not None):
                                    logger.info("[%s] Generation interrupted", sid)
                                    gemini_text = ""
                                    user_text = ""
                                    await websocket.send(json.dumps({"interrupted": "True"}))
                                    continue

                                # Usage metadata
                                if response.usage_metadata:
                                    logger.info(
                                        "[%s] Tokens used: %s", sid,
                                        response.usage_metadata.total_token_count,
                                    )

                                # Session resumption — save handle to disk
                                if response.session_resumption_update:
                                    update = response.session_resumption_update
                                    logger.info(
                                        "[%s] Session resumption update: resumable=%s, has_handle=%s",
                                        sid, update.resumable, bool(update.new_handle),
                                    )
                                    if update.new_handle:
                                        _save_session_handle(update.new_handle)
                                        logger.info("[%s] Session handle saved to disk", sid)

                                # Output transcription (Gemini's speech as text)
                                # Accumulate incremental text and send cumulative
                                if (response.server_content
                                        and hasattr(response.server_content, "output_transcription")
                                        and response.server_content.output_transcription is not None):
                                    gemini_text += response.server_content.output_transcription.text
                                    await websocket.send(json.dumps({
                                        "transcription": {
                                            "text": gemini_text,
                                            "sender": "Gemini",
                                            "finished": False,
                                        }
                                    }))

                                # Input transcription (User's speech as text)
                                # Accumulate and send full text when finished
                                if (response.server_content
                                        and hasattr(response.server_content, "input_transcription")
                                        and response.server_content.input_transcription is not None):
                                    user_text += response.server_content.input_transcription.text
                                    finished = response.server_content.input_transcription.finished
                                    await websocket.send(json.dumps({
                                        "transcription": {
                                            "text": user_text,
                                            "sender": "User",
                                            "finished": finished,
                                        }
                                    }))
                                    if finished:
                                        user_text = ""

                                if response.server_content is None:
                                    continue

                                # Model turn — audio and text parts
                                model_turn = response.server_content.model_turn
                                if model_turn:
                                    for part in model_turn.parts:
                                        # Text from model turn — also accumulate
                                        if hasattr(part, "text") and part.text is not None:
                                            gemini_text += part.text
                                            await websocket.send(json.dumps({
                                                "transcription": {
                                                    "text": gemini_text,
                                                    "sender": "Gemini",
                                                    "finished": False,
                                                }
                                            }))

                                        # Audio output
                                        elif hasattr(part, "inline_data") and part.inline_data is not None:
                                            try:
                                                audio_b64 = base64.b64encode(
                                                    part.inline_data.data
                                                ).decode("utf-8")
                                                await websocket.send(json.dumps({"audio": audio_b64}))
                                            except Exception as e:
                                                logger.error("[%s] Audio encoding error: %s", sid, e)

                                # Turn complete — send full accumulated text and reset
                                if response.server_content and response.server_content.turn_complete:
                                    logger.info("[%s] Turn complete", sid)
                                    await websocket.send(json.dumps({
                                        "transcription": {
                                            "text": gemini_text,
                                            "sender": "Gemini",
                                            "finished": True,
                                        }
                                    }))
                                    gemini_text = ""

                        except websockets.exceptions.ConnectionClosedOK:
                            logger.info("[%s] Client disconnected (receive)", sid)
                            break
                        except Exception as e:
                            err_str = str(e)
                            if "Deadline" in err_str or "1011" in err_str:
                                # Gemini deadline timeout — non-fatal, keep listening
                                logger.warning("[%s] Gemini deadline timeout, continuing...", sid)
                                continue
                            logger.error("[%s] Error in receive loop: %s", sid, e)
                            break

                except Exception as e:
                    logger.error("[%s] Receive task error: %s", sid, e)

            # Run send, receive, and keepalive concurrently
            send_task = asyncio.create_task(send_to_gemini())
            receive_task = asyncio.create_task(receive_from_gemini())
            keepalive_task = asyncio.create_task(keepalive())

            try:
                await asyncio.gather(send_task, receive_task)
            finally:
                session_alive = False
                keepalive_task.cancel()

    except Exception as e:
        logger.error("[%s] Screen session error: %s", sid, e)
    finally:
        logger.info("[%s] Screen session closed", sid)

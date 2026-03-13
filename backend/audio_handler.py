"""
Audio generation handler — TTS via Gemini Live API.
"""

import json
import base64
import io
import wave

from google.genai import types

from config import client, GEMINI_LIVE_MODEL, AUDIO_SAMPLE_RATE
from logger import get_logger

logger = get_logger("audio")

VOICES = ["Puck", "Charon", "Kore", "Fenrir", "Aoede"]


async def handle_session(websocket, sid: str) -> None:
    """Audio generation session — handle TTS requests."""
    logger.info("[%s] Audio session started", sid)

    # Send available voices
    await websocket.send(json.dumps({"available_voices": VOICES}))

    try:
        async for raw in websocket:
            try:
                data = json.loads(raw)
                if "tts_request" in data:
                    req = data["tts_request"]
                    await _handle_tts(
                        websocket, sid,
                        req.get("text", ""),
                        req.get("voice", "Puck"),
                    )
                elif "get_voices" in data:
                    await websocket.send(json.dumps({"available_voices": VOICES}))
            except json.JSONDecodeError as e:
                logger.error("[%s] Invalid JSON: %s", sid, e)
            except Exception as e:
                logger.error("[%s] Message error: %s", sid, e)
                await websocket.send(json.dumps({
                    "error": {"message": str(e), "code": "AUDIO_ERROR"},
                    "tts_status": "error",
                }))
    except Exception as e:
        logger.error("[%s] Audio session error: %s", sid, e)
    finally:
        logger.info("[%s] Audio session closed", sid)


async def _handle_tts(websocket, sid: str, text: str, voice: str) -> None:
    """Generate speech from text using Gemini Live API."""
    if not text.strip():
        await websocket.send(json.dumps({
            "error": {"message": "Empty text", "code": "EMPTY_INPUT"}
        }))
        return

    if voice not in VOICES:
        voice = "Puck"

    logger.info("[%s] TTS: voice=%s, %d chars", sid, voice, len(text))
    await websocket.send(json.dumps({"tts_status": "generating", "voice": voice}))

    config = types.LiveConnectConfig(
        response_modalities=["AUDIO"],
        speech_config=types.SpeechConfig(
            voice_config=types.VoiceConfig(
                prebuilt_voice_config=types.PrebuiltVoiceConfig(voice_name=voice)
            )
        ),
        system_instruction=(
            "You are a text-to-speech engine. Read the following text aloud exactly "
            "as written, with natural intonation and pacing. Do not add commentary."
        ),
    )

    all_audio = bytearray()

    try:
        async with client.aio.live.connect(model=GEMINI_LIVE_MODEL, config=config) as session:
            # Send text to speak
            await session.send(input=types.LiveClientContent(
                turns=[
                    types.Content(
                        role="user",
                        parts=[types.Part(text=f"Please read this text aloud:\n\n{text}")],
                    )
                ],
                turn_complete=True,
            ))

            # Receive audio chunks
            async for response in session.receive():
                sc = response.server_content
                if sc is None:
                    continue

                if sc.model_turn:
                    for part in sc.model_turn.parts:
                        if part.inline_data and part.inline_data.data:
                            audio_bytes = part.inline_data.data
                            all_audio.extend(audio_bytes)
                            await websocket.send(json.dumps({
                                "tts_audio": base64.b64encode(audio_bytes).decode("utf-8"),
                            }))

                if sc.turn_complete:
                    break

        # Build WAV and send completion
        wav_b64 = _pcm_to_wav_b64(bytes(all_audio), AUDIO_SAMPLE_RATE)
        duration = len(all_audio) / (AUDIO_SAMPLE_RATE * 2)

        await websocket.send(json.dumps({
            "tts_status": "complete",
            "tts_wav": wav_b64,
            "duration_seconds": duration,
        }))

        logger.info("[%s] TTS complete: %.1fs", sid, duration)

    except Exception as e:
        logger.error("[%s] TTS error: %s", sid, e)
        await websocket.send(json.dumps({
            "error": {"message": f"TTS failed: {e}", "code": "TTS_ERROR"},
            "tts_status": "error",
        }))


def _pcm_to_wav_b64(pcm: bytes, sample_rate: int) -> str:
    """Convert raw PCM 16-bit mono to base64 WAV."""
    buf = io.BytesIO()
    with wave.open(buf, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sample_rate)
        wf.writeframes(pcm)
    buf.seek(0)
    return base64.b64encode(buf.read()).decode("utf-8")

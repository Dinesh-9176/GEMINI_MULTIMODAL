"""
Chat handler — text + image multimodal chat via Gemini.
Streaming responses over WebSocket.
"""

import json
import base64

from google.genai import types

from config import client, GEMINI_CHAT_MODEL
from logger import get_logger

logger = get_logger("chat")


async def handle_session(websocket, sid: str) -> None:
    """Chat session — process text + image messages in a loop."""
    logger.info("[%s] Chat session started", sid)
    history: list[dict] = []

    try:
        async for raw in websocket:
            try:
                data = json.loads(raw)
                if "text" in data or "images" in data:
                    await _handle_message(websocket, sid, data, history)
            except json.JSONDecodeError as e:
                logger.error("[%s] Invalid JSON: %s", sid, e)
            except Exception as e:
                logger.error("[%s] Message error: %s", sid, e)
                await websocket.send(json.dumps({
                    "error": {"message": str(e), "code": "CHAT_ERROR"}
                }))
    except Exception as e:
        logger.error("[%s] Chat session error: %s", sid, e)
    finally:
        logger.info("[%s] Chat session closed", sid)


async def _handle_message(websocket, sid: str, data: dict, history: list[dict]) -> None:
    """Process a single chat message (text + optional images)."""
    text = data.get("text", "")
    images = data.get("images", [])

    logger.info("[%s] Message: %d chars, %d images", sid, len(text), len(images))

    # Build parts
    parts: list[types.Part] = []
    for img in images:
        try:
            parts.append(types.Part.from_bytes(
                data=base64.b64decode(img["data"]),
                mime_type=img.get("mime_type", "image/jpeg"),
            ))
        except Exception as e:
            logger.error("[%s] Image decode error: %s", sid, e)

    if text:
        parts.append(types.Part(text=text))

    if not parts:
        await websocket.send(json.dumps({
            "error": {"message": "Empty message", "code": "EMPTY_INPUT"}
        }))
        return

    # Store in history
    history.append({"role": "user", "parts_text": text})

    # Build conversation contents from history
    contents: list[types.Content] = []
    for entry in history[-20:]:
        t = entry.get("parts_text", "")
        if t:
            contents.append(types.Content(role=entry["role"], parts=[types.Part(text=t)]))

    # Replace last entry with full parts (includes images)
    contents[-1] = types.Content(role="user", parts=parts)

    try:
        # Send thinking indicator
        await websocket.send(json.dumps({
            "transcription": {"text": "", "sender": "Gemini", "finished": False}
        }))

        # Stream response
        full_text = ""
        response = await client.aio.models.generate_content_stream(
            model=GEMINI_CHAT_MODEL,
            contents=contents,
        )
        async for chunk in response:
            if chunk.text:
                full_text += chunk.text
                await websocket.send(json.dumps({
                    "transcription": {
                        "text": full_text,
                        "sender": "Gemini",
                        "finished": False,
                    }
                }))

        # Final message
        await websocket.send(json.dumps({
            "transcription": {
                "text": full_text,
                "sender": "Gemini",
                "finished": True,
            }
        }))

        history.append({"role": "model", "parts_text": full_text})
        logger.info("[%s] Response: %d chars", sid, len(full_text))

    except Exception as e:
        logger.error("[%s] Gemini error: %s", sid, e)
        await websocket.send(json.dumps({
            "error": {"message": str(e), "code": "GEMINI_ERROR"}
        }))

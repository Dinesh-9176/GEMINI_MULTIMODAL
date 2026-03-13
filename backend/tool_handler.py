"""
Tool handler — Google Search grounding via Gemini.
"""

import json

from google.genai import types

from config import client, GEMINI_CHAT_MODEL
from logger import get_logger

logger = get_logger("tools")

TOOLS_INFO = [
    {
        "name": "google_search",
        "description": "Native Gemini Google Search Grounding",
        "parameters": ["query"],
    },
]

grounding_tool = types.Tool(google_search=types.GoogleSearch())


async def handle_session(websocket, sid: str) -> None:
    """Tool calling session — Google Search grounding."""
    logger.info("[%s] Tools session started", sid)

    # Send tools info
    await websocket.send(json.dumps({"tools_info": TOOLS_INFO}))

    history: list[dict] = []

    try:
        async for raw in websocket:
            try:
                data = json.loads(raw)
                if "text" in data:
                    await _handle_message(websocket, sid, data["text"], history)
            except json.JSONDecodeError as e:
                logger.error("[%s] Invalid JSON: %s", sid, e)
            except Exception as e:
                logger.error("[%s] Message error: %s", sid, e)
                await websocket.send(json.dumps({
                    "error": {"message": str(e), "code": "TOOL_ERROR"}
                }))
    except Exception as e:
        logger.error("[%s] Tools session error: %s", sid, e)
    finally:
        logger.info("[%s] Tools session closed", sid)


async def _handle_message(
    websocket, sid: str, text: str, history: list[dict]
) -> None:
    """Process a message with Google Search grounding."""
    logger.info("[%s] Query: %s", sid, text[:100])

    # Build conversation contents
    contents: list[types.Content] = []
    for entry in history[-20:]:
        t = entry.get("parts_text", "")
        if t:
            contents.append(
                types.Content(role=entry["role"], parts=[types.Part(text=t)])
            )

    contents.append(types.Content(role="user", parts=[types.Part(text=text)]))
    history.append({"role": "user", "parts_text": text})

    config = types.GenerateContentConfig(
        tools=[grounding_tool],
        system_instruction=(
            "Always use Google Search to find the most up-to-date, real-time "
            "information before answering. Never rely on your training data for "
            "factual questions about current events, scores, results, news, or "
            "anything that may have changed recently. Search first, then answer "
            "based on the search results."
        ),
    )

    response = await client.aio.models.generate_content(
        model=GEMINI_CHAT_MODEL,
        contents=contents,
        config=config,
    )

    # Extract text
    text_parts = []
    if response.candidates and response.candidates[0].content:
        for part in response.candidates[0].content.parts:
            if part.text:
                text_parts.append(part.text)

    final_text = "".join(text_parts) or "(No response)"

    # Extract grounding metadata
    grounding = None
    if response.candidates and response.candidates[0].grounding_metadata:
        gm = response.candidates[0].grounding_metadata
        grounding = {}
        if gm.search_entry_point and gm.search_entry_point.rendered_content:
            grounding["rendered_content"] = gm.search_entry_point.rendered_content
        if gm.grounding_chunks:
            grounding["sources"] = [
                {
                    "title": c.web.title if c.web else None,
                    "uri": c.web.uri if c.web else None,
                }
                for c in gm.grounding_chunks
                if c.web
            ]

    message = {
        "transcription": {
            "text": final_text,
            "sender": "Gemini",
            "finished": True,
        }
    }
    if grounding:
        message["grounding_metadata"] = grounding

    await websocket.send(json.dumps(message))
    history.append({"role": "model", "parts_text": final_text})
    logger.info("[%s] Grounded response sent", sid)

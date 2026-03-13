"""
WebSocket server — entry point and connection router.
Each mode handler owns its full message lifecycle.
"""

import json
import uuid
import signal
import asyncio
from datetime import datetime, timezone

import websockets

from config import WS_HOST, WS_PORT
from logger import get_logger
import screen_handler
import chat_handler
import audio_handler
import tool_handler

logger = get_logger("server")


async def handle_connection(websocket):
    """Handle a single WebSocket client connection."""
    remote = getattr(websocket, "remote_address", "unknown")
    logger.info("New connection from %s", remote)

    try:
        # Wait for config message
        raw = await asyncio.wait_for(websocket.recv(), timeout=30.0)
        data = json.loads(raw)
        mode = data.get("mode", "chat")
        sid = str(uuid.uuid4())[:8]

        # Send session confirmation
        await websocket.send(json.dumps({
            "session": {
                "id": sid,
                "mode": mode,
                "status": "connected",
                "started_at": datetime.now(timezone.utc).isoformat(),
            }
        }))

        logger.info("[%s] Session started, mode=%s", sid, mode)

        # Dispatch — each handler owns the full message loop
        if mode == "screen_share":
            await screen_handler.handle_session(websocket, sid)
        elif mode == "chat":
            await chat_handler.handle_session(websocket, sid)
        elif mode == "audio_gen":
            await audio_handler.handle_session(websocket, sid)
        elif mode == "tools":
            await tool_handler.handle_session(websocket, sid)
        else:
            logger.warning("[%s] Unknown mode: %s", sid, mode)

    except asyncio.TimeoutError:
        logger.warning("Connection from %s timed out waiting for config", remote)
    except websockets.exceptions.ConnectionClosed as e:
        logger.info("Connection closed: %s", e)
    except Exception as e:
        logger.error("Connection error: %s", e)


async def main():
    """Start the WebSocket server."""
    logger.info("Starting server on ws://%s:%d", WS_HOST, WS_PORT)

    stop = asyncio.get_event_loop().create_future()

    def shutdown(sig):
        logger.info("Received %s, shutting down...", sig.name)
        if not stop.done():
            stop.set_result(None)

    loop = asyncio.get_event_loop()
    for sig in (signal.SIGINT, signal.SIGTERM):
        try:
            loop.add_signal_handler(sig, shutdown, sig)
        except NotImplementedError:
            pass  # Windows

    async with websockets.serve(
        handle_connection,
        WS_HOST,
        WS_PORT,
        max_size=10 * 1024 * 1024,
        ping_interval=30,
        ping_timeout=10,
    ):
        logger.info("Server listening on ws://%s:%d", WS_HOST, WS_PORT)
        logger.info("Modes: chat | screen_share | audio_gen | tools")
        try:
            await stop
        except asyncio.CancelledError:
            pass

    logger.info("Server stopped.")


if __name__ == "__main__":
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        pass

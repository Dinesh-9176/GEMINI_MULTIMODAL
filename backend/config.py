"""
Centralized configuration — loads .env and exposes all settings.
"""

import os
from pathlib import Path
from dotenv import load_dotenv
from google import genai

# Load .env from the backend directory
BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env")

# ── Google Gemini ─────────────────────────────────────────────
GOOGLE_API_KEY = os.getenv("GOOGLE_API_KEY", "")

# Models
GEMINI_LIVE_MODEL = "gemini-2.5-flash-native-audio-preview-12-2025"
GEMINI_CHAT_MODEL = "gemini-2.5-flash"

# Shared Gemini client — picks up GOOGLE_API_KEY from environment
client = genai.Client()

# ── WebSocket Server ──────────────────────────────────────────
WS_HOST = os.getenv("WS_HOST", "localhost")
WS_PORT = int(os.getenv("WS_PORT", "9084"))

# ── Logging ───────────────────────────────────────────────────
LOG_LEVEL = os.getenv("LOG_LEVEL", "DEBUG")
LOG_DIR = BASE_DIR / "logs"

# ── Audio ─────────────────────────────────────────────────────
AUDIO_SAMPLE_RATE = 24000
AUDIO_INPUT_SAMPLE_RATE = 16000

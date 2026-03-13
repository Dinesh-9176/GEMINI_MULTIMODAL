# Gemini Studio — Multimodal AI Platform

A full-stack real-time multimodal AI application powered by **Google Gemini 2.5 Flash**. Supports text chat with image understanding, live screen sharing with voice, text-to-speech generation, and Google Search grounded function calling — all over WebSockets.

---

## Table of Contents

- [Architecture Overview](#architecture-overview)
- [Features](#features)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Backend](#backend)
  - [WebSocket Server](#websocket-server)
  - [Chat Handler](#chat-handler)
  - [Screen Share Handler](#screen-share-handler)
  - [Audio Generation Handler](#audio-generation-handler)
  - [Tool Handler](#tool-handler)
  - [Configuration](#configuration)
  - [Logging](#logging)
- [Frontend](#frontend)
  - [Pages](#pages)
  - [Components](#components)
  - [Hooks](#hooks)
  - [Utilities](#utilities)
- [WebSocket Protocol](#websocket-protocol)
- [Multimodal Capabilities](#multimodal-capabilities)
- [Session Management](#session-management)
- [Audio Pipeline](#audio-pipeline)
- [Setup & Running](#setup--running)

---

## Architecture Overview

```
┌─────────────────────────────────────────────────────────┐
│                    Frontend (Next.js)                   │
│                                                         │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌───────────┐   │
│  │   Chat   │ │  Screen  │ │  Audio   │ │   Tools   │   │
│  │   Page   │ │  Share   │ │   Gen    │ │   Page    │   │
│  └────┬─────┘ └────┬─────┘ └────┬─────┘ └─────┬─────┘   │
│       │             │            │              │       │
│       └─────────────┴────────────┴──────────────┘       │
│                         │                               │
│              ┌──────────┴──────────┐                    │
│              │  useGeminiWebSocket │                    │
│              │       (Hook)        │                    │
│              └──────────┬──────────┘                    │
└─────────────────────────┼───────────────────────────────┘
                          │ WebSocket (ws://localhost:9084)
┌─────────────────────────┼───────────────────────────────┐
│                    Backend (Python)                     │
│              ┌──────────┴──────────┐                    │
│              │  WebSocket Server   │                    │
│              │  (Connection Router)│                    │
│              └──────────┬──────────┘                    │
│       ┌─────────┬───────┴───────┬──────────┐            │
│  ┌────┴───┐ ┌───┴────┐ ┌───────┴──┐ ┌─────┴────┐        │
│  │  Chat  │ │ Screen │ │  Audio   │ │   Tool   │        │
│  │Handler │ │Handler │ │ Handler  │ │ Handler  │        │
│  └────┬───┘ └───┬────┘ └────┬─────┘ └─────┬────┘        │
│       │         │           │              │            │
│       └─────────┴───────────┴──────────────┘            │
│                         │                               │
│              ┌──────────┴──────────┐                    │
│              │  Google Gemini API  │                    │
│              │  (genai.Client)     │                    │
│              └─────────────────────┘                    │
└─────────────────────────────────────────────────────────┘
```

### Data Flow

1. **Client** connects via WebSocket and sends a config message with the desired mode
2. **Server** assigns a session ID, confirms connection, and routes to the appropriate handler
3. **Handler** manages the full message lifecycle — receiving client data, communicating with Gemini, and streaming responses back
4. Each handler owns its connection to the Gemini API independently

---

## Features

| Feature | Mode | Description |
|---------|------|-------------|
| **Text Chat** | `chat` | Send text messages and get streaming AI responses |
| **Image Understanding** | `chat` | Attach images (JPEG, PNG) for visual Q&A |
| **Live Screen Sharing** | `screen_share` | Share your screen in real-time with AI commentary |
| **Voice Conversation** | `screen_share` | Speak and hear Gemini respond with audio |
| **Speech Interruption** | `screen_share` | Interrupt Gemini mid-response by speaking |
| **Text-to-Speech** | `audio_gen` | Convert text to natural speech with multiple voices |
| **WAV Download** | `audio_gen` | Download generated audio as WAV files |
| **Google Search** | `tools` | Real-time search grounding for up-to-date answers |
| **Session History** | All | Track and browse past sessions in the sidebar |
| **Session Resumption** | `screen_share` | Resume Gemini Live sessions after disconnection |
| **Live Transcription** | `screen_share` | Real-time speech-to-text for both user and Gemini |

---

## Tech Stack

### Backend
| Technology | Purpose |
|-----------|---------|
| **Python 3.12+** | Runtime |
| **websockets** (>=15.0) | WebSocket server |
| **google-genai** (>=1.0.0) | Gemini API client |
| **python-dotenv** | Environment configuration |
| **asyncio** | Async concurrency |

### Frontend
| Technology | Purpose |
|-----------|---------|
| **Next.js 16** | React framework |
| **React 19** | UI library |
| **TypeScript 5** | Type safety |
| **Tailwind CSS 4** | Styling |
| **Web Audio API** | Audio playback |
| **MediaStream API** | Screen capture & mic recording |

---

## Project Structure

```
multimodal_gemini/
├── backend/
│   ├── .env                    # API keys (GOOGLE_API_KEY)
│   ├── pyproject.toml          # Python dependencies & scripts
│   ├── uv.lock                 # Dependency lock file
│   ├── main.py                 # Entry point
│   ├── config.py               # Centralized configuration
│   ├── logger.py               # Structured logging (console + file)
│   ├── websocket_server.py     # WebSocket server & connection router
│   ├── chat_handler.py         # Text + image chat mode
│   ├── screen_handler.py       # Screen share + voice mode
│   ├── audio_handler.py        # Text-to-speech mode
│   ├── tool_handler.py         # Google Search grounding mode
│   ├── session_handles.json    # Persisted Gemini session handles (runtime)
│   └── logs/
│       └── server.log          # Rotating log files (30-day retention)
│
└── frontend/
    ├── package.json            # Node.js dependencies
    ├── next.config.ts          # Next.js configuration
    ├── tsconfig.json           # TypeScript configuration
    ├── postcss.config.mjs      # PostCSS + Tailwind setup
    └── src/
        ├── app/
        │   ├── layout.tsx      # Root layout (sidebar + main area)
        │   ├── page.tsx        # Home redirect → /chat
        │   ├── globals.css     # Global styles + Tailwind directives
        │   ├── chat/
        │   │   └── page.tsx    # Chat interface
        │   ├── screen-share/
        │   │   └── page.tsx    # Screen share interface
        │   ├── audio-generation/
        │   │   └── page.tsx    # TTS interface
        │   └── external-tools/
        │       └── page.tsx    # Tools interface
        ├── components/
        │   ├── sidebar.tsx     # Navigation + session history
        │   └── status-bar.tsx  # Connection status + activity badges
        ├── hooks/
        │   ├── useWebSocket.ts     # Core WebSocket communication
        │   ├── useAudioRecorder.ts # Microphone capture + downsampling
        │   └── useScreenShare.ts   # Screen capture + frame extraction
        └── lib/
            ├── logger.ts           # Client-side logging
            └── sessionHistory.ts   # localStorage session persistence
```

---

## Backend

### WebSocket Server

**File**: `websocket_server.py`

The central entry point. Accepts WebSocket connections, waits for a config message specifying the mode, and delegates to the appropriate handler.

- **Host/Port**: `localhost:9084` (configurable via `.env`)
- **Max message size**: 10 MB
- **Ping keepalive**: 30s interval, 10s timeout
- **Graceful shutdown**: Handles SIGINT/SIGTERM

**Connection flow**:
```
Client connects → sends {"type": "config", "mode": "chat"}
                ← receives {"session": {"id": "a1b2c3d4", "mode": "chat", "status": "connected", "started_at": "..."}}
                → handler takes over the full message loop
```

### Chat Handler

**File**: `chat_handler.py` | **Mode**: `chat` | **API**: `generate_content_stream`

Handles text + image multimodal conversations using the Gemini Chat model (`gemini-2.5-flash`).

- Maintains conversation history (last 20 messages)
- Supports multiple image attachments per message (base64 encoded)
- Streams responses token-by-token back to the client
- Sends cumulative text (not incremental) so the frontend always has the full response

**Client → Server**:
```json
{"text": "What's in this image?", "images": [{"data": "base64...", "mime_type": "image/jpeg"}]}
```

**Server → Client** (streaming):
```json
{"transcription": {"text": "I can see...", "sender": "Gemini", "finished": false}}
{"transcription": {"text": "I can see a cat on a table.", "sender": "Gemini", "finished": true}}
```

### Screen Share Handler

**File**: `screen_handler.py` | **Mode**: `screen_share` | **API**: Gemini Live (`aio.live.connect`)

The most feature-rich handler. Manages real-time bidirectional audio + video streaming with Gemini Live API.

**Architecture**: Three concurrent async tasks running inside `async with session`:

```
┌─────────────────────────────────────────┐
│          Gemini Live Session            │
│                                         │
│  ┌──────────────┐  ┌────────────────┐   │
│  │ send_to_     │  │ receive_from_  │   │
│  │ gemini()     │  │ gemini()       │   │
│  │              │  │                │   │
│  │ audio ──────►│  │◄──── audio    │   │
│  │ images ─────►│  │◄──── text     │   │
│  │ text ───────►│  │◄──── transcr. │   │
│  └──────────────┘  └────────────────┘   │
│                                         │
│  ┌──────────────┐                       │
│  │ keepalive()  │ sends silent PCM      │
│  │ every 5s     │ to prevent timeout    │
│  └──────────────┘                       │
└─────────────────────────────────────────┘
```

**Gemini Live Config**:
- Response modality: `AUDIO`
- Voice: `Kore` (en-US)
- Session resumption: Enabled (loads/saves handles from `session_handles.json`)
- Context window compression: `SlidingWindow` (removes the 2-minute audio+video limit)
- Input/Output audio transcription: Enabled

**Key behaviors**:
- `while True` loop around `session.receive()` — critical because the async iterator ends after each turn
- Accumulates transcription text server-side, sends cumulative text to client
- Deadline timeout errors (`1011`) are treated as non-fatal — the receive loop continues
- Keepalive sends 0.5s of silent PCM every 5 seconds during idle periods
- Session handles are persisted to disk for cross-session resumption

### Audio Generation Handler

**File**: `audio_handler.py` | **Mode**: `audio_gen` | **API**: Gemini Live (`aio.live.connect`)

Text-to-speech generation using Gemini Live API with audio-only response.

- Creates a fresh Gemini Live session per TTS request
- Collects all audio chunks, then assembles a WAV file
- Supports 5 built-in voices: Puck, Charon, Kore, Fenrir, Aoede
- Streams audio chunks for real-time playback while building WAV

**Available Voices**:
| Voice | Description |
|-------|-------------|
| Puck | Default, balanced |
| Charon | Deep, authoritative |
| Kore | Clear, feminine |
| Fenrir | Strong, masculine |
| Aoede | Melodic, expressive |

**Server → Client** (sequence):
```json
{"available_voices": ["Puck", "Charon", "Kore", "Fenrir", "Aoede"]}
{"tts_status": "generating"}
{"tts_audio": "base64_chunk..."}
{"tts_status": "complete", "tts_wav": "base64_full_wav...", "duration_seconds": 2.5}
```

### Tool Handler

**File**: `tool_handler.py` | **Mode**: `tools` | **API**: `generate_content`

Google Search grounded question answering. Uses Gemini's native `GoogleSearch` tool for real-time web data.

- Sends tool metadata to client on connect
- Uses `types.Tool(google_search=types.GoogleSearch())` for grounding
- System instruction forces search usage for factual queries
- Extracts grounding metadata (sources, rendered content)

**Server → Client**:
```json
{
  "transcription": {"text": "According to...", "sender": "Gemini", "finished": true},
  "grounding_metadata": {
    "rendered_content": "...",
    "sources": [{"title": "Source", "uri": "https://..."}]
  }
}
```

### Configuration

**File**: `config.py`

| Setting | Value | Source |
|---------|-------|--------|
| `GOOGLE_API_KEY` | API key | `.env` |
| `GEMINI_LIVE_MODEL` | `gemini-2.5-flash-native-audio-preview-12-2025` | Hardcoded |
| `GEMINI_CHAT_MODEL` | `gemini-2.5-flash` | Hardcoded |
| `WS_HOST` | `localhost` | `.env` / default |
| `WS_PORT` | `9084` | `.env` / default |
| `LOG_LEVEL` | `DEBUG` | `.env` / default |
| `AUDIO_SAMPLE_RATE` | `24000` Hz | Hardcoded |
| `AUDIO_INPUT_SAMPLE_RATE` | `16000` Hz | Hardcoded |

A shared `genai.Client()` instance is created once and imported by all handlers.

### Logging

**File**: `logger.py`

Structured logging with dual output:
- **Console**: ANSI color-coded by level (cyan=DEBUG, green=INFO, yellow=WARN, red=ERROR)
- **File**: Daily rotating `logs/server.log` with 30-day retention
- Format: `YYYY-MM-DD HH:MM:SS │ LEVEL │ module │ message`

---

## Frontend

### Pages

#### Chat (`/chat`)
- Text input with Enter-to-send (Shift+Enter for newline)
- Multiple image upload via file picker
- Image preview strip with individual removal
- Streaming response with blinking cursor
- Message bubbles (blue = user, gray = Gemini)
- Auto-scroll to latest message

#### Screen Share (`/screen-share`)
- One-click session start (connects WebSocket + starts screen capture + mic)
- Real-time screen sharing at 2 fps (JPEG, max 1024px, 0.7 quality)
- Microphone capture at 16 kHz (downsampled from native rate)
- Live transcription display (both user speech and Gemini speech)
- Mic mute/unmute toggle
- Supplementary text input while sharing
- Connection state machine: Landing → Connecting → Active

#### Audio Generation (`/audio-generation`)
- Large text area (8 rows) with character count
- Voice selector dropdown (5 voices)
- Generate button with spinner state
- Audio player with native controls
- WAV download button
- Generation history with playback

#### External Tools (`/external-tools`)
- Query input for search-grounded questions
- Tool call visualization showing step-by-step execution
- Collapsible "Available Tools" side panel
- Arguments and results display per tool call

### Components

#### Sidebar (`sidebar.tsx`)
- Fixed 256px width, dark blue theme
- 4-item navigation with active state highlighting
- SVG icons per mode
- Collapsible "Recent Sessions" section
- Sessions show: mode (color-coded), session ID, date/time, message count
- Clear history button
- Polls localStorage every 3 seconds for updates

#### Status Bar (`status-bar.tsx`)
- Connection indicator (green dot = connected, gray = disconnected)
- Current mode display
- Session ID (monospace)
- Activity badges (right-aligned):
  - **Mic** (red pulse) — microphone active
  - **Screen** (purple pulse) — screen sharing active
  - **Generating** (amber pulse) — TTS in progress

### Hooks

#### `useGeminiWebSocket(mode)` — Core Communication
The central hook powering all 4 modes. Manages:
- WebSocket connection lifecycle
- Message parsing and state updates
- Audio queue playback (Web Audio API at 24 kHz)
- Session tracking and localStorage persistence
- Turn completion tracking (prevents duplicate messages)

**Returns**: `{ isConnected, sessionId, messages, currentGeminiText, isGeminiSpeaking, toolCalls, ttsStatus, ttsWav, availableVoices, toolsInfo, connect, disconnect, sendText, sendAudio, sendImage, sendTTSRequest }`

#### `useAudioRecorder(onAudioData)` — Microphone Capture
- Requests mic permission with echo cancellation + noise suppression
- Captures via `ScriptProcessorNode` (4096-sample chunks)
- Downsamples from browser native rate to 16 kHz
- Converts Float32 → Int16 PCM → Base64
- Calls `onAudioData(base64Chunk)` per frame

#### `useScreenShare(onFrame, fps)` — Screen Capture
- Uses `getDisplayMedia()` for screen selection
- Captures frames via canvas at configurable FPS (default: 2)
- Scales to max 1024px maintaining aspect ratio
- Compresses to JPEG at 0.7 quality
- Calls `onFrame(base64Data, "image/jpeg")` per frame

### Utilities

#### `sessionHistory.ts` — Session Persistence
- Stores session records in `localStorage` under key `gemini_session_history`
- Max 20 records (oldest removed first)
- Prevents duplicate entries by session ID
- Interface: `{ id, mode, startedAt, endedAt, messageCount }`

#### `logger.ts` — Client Logging
- Module-prefixed console logging with color
- In-memory ring buffer (500 entries max)
- Levels: debug, info, warn, error

---

## WebSocket Protocol

### Connection Handshake

```
Client → Server:  {"type": "config", "mode": "chat|screen_share|audio_gen|tools"}
Server → Client:  {"session": {"id": "a1b2c3d4", "mode": "chat", "status": "connected", "started_at": "2026-03-12T10:30:00.000Z"}}
```

### Message Types by Mode

#### Chat Mode
| Direction | Message |
|-----------|---------|
| C → S | `{"text": "...", "images": [{"data": "b64", "mime_type": "image/jpeg"}]}` |
| S → C | `{"transcription": {"text": "...", "sender": "Gemini", "finished": bool}}` |
| S → C | `{"error": {"code": "...", "message": "..."}}` |

#### Screen Share Mode
| Direction | Message |
|-----------|---------|
| C → S | `{"realtime_input": {"media_chunks": [{"mime_type": "audio/pcm", "data": "b64"}]}}` |
| C → S | `{"realtime_input": {"media_chunks": [{"mime_type": "image/jpeg", "data": "b64"}]}}` |
| C → S | `{"text": "supplementary message"}` |
| S → C | `{"audio": "b64_pcm_chunk"}` |
| S → C | `{"transcription": {"text": "...", "sender": "User\|Gemini", "finished": bool}}` |
| S → C | `{"interrupted": "True"}` |

#### Audio Generation Mode
| Direction | Message |
|-----------|---------|
| S → C | `{"available_voices": ["Puck", "Charon", ...]}` |
| C → S | `{"tts_request": {"text": "...", "voice": "Puck"}}` |
| S → C | `{"tts_status": "generating"}` |
| S → C | `{"tts_audio": "b64_chunk"}` |
| S → C | `{"tts_status": "complete", "tts_wav": "b64_wav", "duration_seconds": float}` |

#### Tools Mode
| Direction | Message |
|-----------|---------|
| S → C | `{"tools_info": [{"name": "google_search", ...}]}` |
| C → S | `{"text": "search query"}` |
| S → C | `{"tool_call": {"function_name": "...", "arguments": {...}, "result": ..., "step": int}}` |
| S → C | `{"transcription": {"text": "...", "sender": "Gemini", "finished": true}, "grounding_metadata": {...}}` |

---

## Multimodal Capabilities

### Input Modalities
| Modality | Format | Used In |
|----------|--------|---------|
| **Text** | UTF-8 string | Chat, Screen Share, Tools |
| **Images** | Base64 JPEG/PNG | Chat (upload), Screen Share (capture) |
| **Audio** | 16-bit PCM, 16 kHz, mono | Screen Share (mic) |

### Output Modalities
| Modality | Format | Used In |
|----------|--------|---------|
| **Text** | Streaming UTF-8 | Chat, Tools |
| **Audio** | 16-bit PCM, 24 kHz, mono | Screen Share, Audio Gen |
| **Transcription** | Text from speech | Screen Share (both directions) |
| **Grounding** | Search sources + metadata | Tools |

### Gemini Models Used
| Model | Purpose | Modes |
|-------|---------|-------|
| `gemini-2.5-flash` | Text/image understanding, search grounding | Chat, Tools |
| `gemini-2.5-flash-native-audio-preview-12-2025` | Real-time audio/video, TTS | Screen Share, Audio Gen |

---

## Session Management

### Frontend Session History
- Stored in browser `localStorage` under `gemini_session_history`
- Saved automatically on WebSocket disconnect
- Shows in sidebar: mode (color-coded), session ID, timestamp, message count
- Max 20 records, oldest auto-removed
- Clearable via UI button

### Backend Session Resumption (Screen Share)
- Gemini Live session handles saved to `backend/session_handles.json`
- Handle loaded on new connection and passed to `SessionResumptionConfig`
- Handle updated whenever Gemini sends `session_resumption_update`
- Handles valid for **2 hours** after session termination
- Requires at least one complete conversation turn before first handle is issued
- Context window compression enabled to allow unlimited session duration

---

## Audio Pipeline

### Recording (Client → Server)
```
Microphone (48kHz) → ScriptProcessor (4096 samples)
    → Downsample to 16kHz (linear interpolation)
    → Float32 → Int16 (clamp to [-32768, 32767])
    → Base64 encode
    → WebSocket send as realtime_input
```

### Playback (Server → Client)
```
WebSocket receive (base64 PCM)
    → Base64 decode → Uint8Array
    → Int16Array → Float32Array (÷ 32768)
    → AudioBuffer (24kHz, mono)
    → BufferSource → AudioContext.destination
    → Queue-based sequential playback
```

### TTS Pipeline
```
Text + Voice → Gemini Live API (audio response)
    → Collect PCM chunks
    → Stream chunks to client (real-time playback)
    → Assemble full PCM → WAV header + data
    → Base64 WAV → client download
```

---

## Setup & Running

### Prerequisites
- Python 3.12+
- Node.js 18+
- Google API key with Gemini access

### Backend Setup
```bash
cd backend

# Create .env file
echo "GOOGLE_API_KEY=your_api_key_here" > .env

# Install dependencies (using uv)
uv sync

# Start the WebSocket server
uv run python main.py
```

Server starts on `ws://localhost:9084`.

### Frontend Setup
```bash
cd frontend

# Install dependencies
npm install

# Start development server
npm run dev
```

App opens at `http://localhost:3000`.

### Environment Variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `GOOGLE_API_KEY` | Yes | — | Google Gemini API key |
| `WS_HOST` | No | `localhost` | WebSocket server host |
| `WS_PORT` | No | `9084` | WebSocket server port |
| `LOG_LEVEL` | No | `DEBUG` | Logging level |

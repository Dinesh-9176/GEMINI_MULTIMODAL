"use client";

import { useRef, useState, useCallback } from "react";
import { createLogger } from "@/lib/logger";
import { saveSession } from "@/lib/sessionHistory";

const log = createLogger("useWebSocket");

export interface TranscriptionMessage {
  text: string;
  sender: "User" | "Gemini";
  finished: boolean;
}

export interface ChatMessage {
  id: string;
  sender: "User" | "Gemini";
  text: string;
  timestamp: Date;
  images?: string[];
}

export interface ToolCall {
  function_name: string;
  arguments: Record<string, unknown>;
  result?: unknown;
  step: number;
}

export type SessionMode = "chat" | "screen_share" | "audio_gen" | "tools";

export function useGeminiWebSocket(mode: SessionMode = "chat") {
  const wsRef = useRef<WebSocket | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [currentGeminiText, setCurrentGeminiText] = useState("");
  const [isGeminiSpeaking, setIsGeminiSpeaking] = useState(false);
  const [toolCalls, setToolCalls] = useState<ToolCall[]>([]);
  const [ttsStatus, setTtsStatus] = useState<string>("");
  const [ttsWav, setTtsWav] = useState<string | null>(null);
  const [availableVoices, setAvailableVoices] = useState<string[]>([]);
  const [toolsInfo, setToolsInfo] = useState<Array<Record<string, unknown>>>([]);

  const audioQueueRef = useRef<string[]>([]);
  const isPlayingRef = useRef(false);
  const audioContextRef = useRef<AudioContext | null>(null);
  const geminiTurnCommittedRef = useRef(false);
  const currentGeminiTextRef = useRef("");

  // Session tracking refs (stable across renders)
  const sessionIdRef = useRef<string | null>(null);
  const sessionStartRef = useRef<string | null>(null);
  const messageCountRef = useRef(0);

  // ── Audio playback ──────────────────────────────────────────
  const playAudioQueue = useCallback(async () => {
    if (isPlayingRef.current || audioQueueRef.current.length === 0) return;
    isPlayingRef.current = true;

    while (audioQueueRef.current.length > 0) {
      const base64Audio = audioQueueRef.current.shift()!;
      try {
        if (!audioContextRef.current) {
          audioContextRef.current = new AudioContext({ sampleRate: 24000 });
        }
        const ctx = audioContextRef.current;
        const binaryString = atob(base64Audio);
        const bytes = new Uint8Array(binaryString.length);
        for (let i = 0; i < binaryString.length; i++) {
          bytes[i] = binaryString.charCodeAt(i);
        }

        const int16 = new Int16Array(bytes.buffer);
        const float32 = new Float32Array(int16.length);
        for (let i = 0; i < int16.length; i++) {
          float32[i] = int16[i] / 32768;
        }

        const audioBuffer = ctx.createBuffer(1, float32.length, 24000);
        audioBuffer.copyToChannel(float32, 0);

        const source = ctx.createBufferSource();
        source.buffer = audioBuffer;
        source.connect(ctx.destination);

        await new Promise<void>((resolve) => {
          source.onended = () => resolve();
          source.start();
        });
      } catch (e) {
        log.error("Audio playback error", e);
      }
    }
    isPlayingRef.current = false;
  }, []);

  // ── Save session to history ──────────────────────────────────
  const saveCurrentSession = useCallback(() => {
    if (sessionIdRef.current && sessionStartRef.current) {
      saveSession({
        id: sessionIdRef.current,
        mode,
        startedAt: sessionStartRef.current,
        endedAt: new Date().toISOString(),
        messageCount: messageCountRef.current,
      });
      log.info(`Session ${sessionIdRef.current} saved to history`);
    }
  }, [mode]);

  // ── Connect ─────────────────────────────────────────────────
  const connect = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) return;

    log.info(`Connecting with mode=${mode}`);
    const ws = new WebSocket("ws://localhost:9084");

    ws.onopen = () => {
      setIsConnected(true);
      ws.send(JSON.stringify({ type: "config", mode }));
      log.info("WebSocket connected, config sent");
    };

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);

        // Session confirmation
        if (data.session) {
          setSessionId(data.session.id);
          sessionIdRef.current = data.session.id;
          sessionStartRef.current = data.session.started_at || new Date().toISOString();
          messageCountRef.current = 0;
          log.info("Session created", data.session);
        }

        // Audio (screen share / audio gen)
        if (data.audio) {
          setIsGeminiSpeaking(true);
          geminiTurnCommittedRef.current = false;
          audioQueueRef.current.push(data.audio);
          playAudioQueue();
        }

        // TTS audio chunks
        if (data.tts_audio) {
          audioQueueRef.current.push(data.tts_audio);
          playAudioQueue();
        }

        // TTS status
        if (data.tts_status) {
          setTtsStatus(data.tts_status);
          if (data.tts_wav) {
            setTtsWav(data.tts_wav);
          }
          log.info("TTS status", data.tts_status);
        }

        // Available voices
        if (data.available_voices) {
          setAvailableVoices(data.available_voices);
        }

        // Tools info
        if (data.tools_info) {
          setToolsInfo(data.tools_info);
        }

        // Tool call progress
        if (data.tool_call) {
          setToolCalls((prev) => [...prev, data.tool_call as ToolCall]);
          log.info("Tool call", data.tool_call);
        }

        // Transcription
        if (data.transcription) {
          const t = data.transcription as TranscriptionMessage;

          if (t.sender === "Gemini") {
            if (t.finished) {
              if (!geminiTurnCommittedRef.current) {
                geminiTurnCommittedRef.current = true;
                const finalText = (t.text || currentGeminiTextRef.current || "").trim();
                setCurrentGeminiText("");
                currentGeminiTextRef.current = "";
                if (finalText) {
                  messageCountRef.current += 1;
                  setMessages((msgs) => [
                    ...msgs,
                    {
                      id: crypto.randomUUID(),
                      sender: "Gemini",
                      text: finalText,
                      timestamp: new Date(),
                    },
                  ]);
                }
              } else {
                setCurrentGeminiText("");
                currentGeminiTextRef.current = "";
              }
              setIsGeminiSpeaking(false);
            } else if (t.text) {
              currentGeminiTextRef.current = t.text;
              setCurrentGeminiText(t.text);
            }
          } else if (t.sender === "User") {
            if (t.finished && t.text) {
              messageCountRef.current += 1;
              setMessages((prev) => [
                ...prev,
                {
                  id: crypto.randomUUID(),
                  sender: "User",
                  text: t.text,
                  timestamp: new Date(),
                },
              ]);
            }
          }
        }

        // Interruption
        if (data.interrupted) {
          setIsGeminiSpeaking(false);
          setCurrentGeminiText("");
          currentGeminiTextRef.current = "";
          geminiTurnCommittedRef.current = false;
          audioQueueRef.current = [];
          log.info("Model interrupted");
        }

        // Error
        if (data.error) {
          const errMsg = data.error?.message || data.error?.code || JSON.stringify(data.error);
          log.error(`Server error: ${errMsg}`, data.error);
        }
      } catch (e) {
        log.error("Error parsing message", e);
      }
    };

    ws.onclose = () => {
      saveCurrentSession();
      setIsConnected(false);
      setIsGeminiSpeaking(false);
      setSessionId(null);
      sessionIdRef.current = null;
      sessionStartRef.current = null;
      log.info("WebSocket disconnected");
    };

    ws.onerror = (err) => {
      log.error("WebSocket error", err);
    };

    wsRef.current = ws;
  }, [mode, playAudioQueue, saveCurrentSession]);

  // ── Disconnect ──────────────────────────────────────────────
  const disconnect = useCallback(() => {
    wsRef.current?.close();
    wsRef.current = null;
    setIsConnected(false);
    setIsGeminiSpeaking(false);
    setSessionId(null);
    audioQueueRef.current = [];
    log.info("Disconnected");
  }, []);

  // ── Send methods ────────────────────────────────────────────
  const sendAudio = useCallback((base64Data: string) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          realtime_input: {
            media_chunks: [{ mime_type: "audio/pcm", data: base64Data }],
          },
        })
      );
    }
  }, []);

  const sendText = useCallback((text: string, images?: Array<{ data: string; mime_type: string }>) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      const payload: Record<string, unknown> = { text };
      if (images && images.length > 0) {
        payload.images = images;
      }
      wsRef.current.send(JSON.stringify(payload));

      // Add to local messages
      messageCountRef.current += 1;
      setMessages((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          sender: "User",
          text,
          timestamp: new Date(),
          images: images?.map(i => i.data),
        },
      ]);

      // Reset tool calls for new query
      if (mode === "tools") {
        setToolCalls([]);
      }

      // Reset turn tracking for the new response
      geminiTurnCommittedRef.current = false;
      currentGeminiTextRef.current = "";
      setCurrentGeminiText("");

      log.info(`Text sent: ${text.slice(0, 80)}`);
    }
  }, [mode]);

  const sendImage = useCallback((base64Data: string, mimeType: string) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          realtime_input: {
            media_chunks: [{ mime_type: mimeType, data: base64Data }],
          },
        })
      );
    }
  }, []);

  const sendTTSRequest = useCallback((text: string, voice: string = "Puck") => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      setTtsStatus("generating");
      setTtsWav(null);
      wsRef.current.send(
        JSON.stringify({ tts_request: { text, voice } })
      );
      log.info(`TTS request: voice=${voice}, text=${text.length} chars`);
    }
  }, []);

  return {
    isConnected,
    sessionId,
    messages,
    currentGeminiText,
    isGeminiSpeaking,
    toolCalls,
    ttsStatus,
    ttsWav,
    availableVoices,
    toolsInfo,
    connect,
    disconnect,
    sendAudio,
    sendText,
    sendImage,
    sendTTSRequest,
  };
}

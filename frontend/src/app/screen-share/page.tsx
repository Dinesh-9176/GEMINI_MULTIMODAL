"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { useGeminiWebSocket, ChatMessage } from "@/hooks/useWebSocket";
import { useAudioRecorder } from "@/hooks/useAudioRecorder";
import { useScreenShare } from "@/hooks/useScreenShare";
import StatusBar from "@/components/status-bar";

export default function ScreenSharePage() {
    const {
        isConnected,
        sessionId,
        messages,
        currentGeminiText,
        isGeminiSpeaking,
        connect,
        disconnect,
        sendAudio,
        sendText,
        sendImage,
    } = useGeminiWebSocket("screen_share");

    const { isRecording, startRecording, stopRecording } = useAudioRecorder(sendAudio);
    const { isSharing, startSharing, stopSharing } = useScreenShare(sendImage, 1);

    const [textInput, setTextInput] = useState("");
    const [isSessionActive, setIsSessionActive] = useState(false);
    const [pendingStart, setPendingStart] = useState(false);
    const messagesEndRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [messages, currentGeminiText]);

    // Start sharing + recording once connected (no setTimeout hack)
    useEffect(() => {
        if (isConnected && pendingStart) {
            setPendingStart(false);
            (async () => {
                const shared = await startSharing();
                if (shared) {
                    await startRecording();
                    setIsSessionActive(true);
                }
            })();
        }
    }, [isConnected, pendingStart, startSharing, startRecording]);

    const startSession = useCallback(() => {
        connect();
        setPendingStart(true);
    }, [connect]);

    const stopSession = useCallback(() => {
        stopRecording();
        stopSharing();
        disconnect();
        setIsSessionActive(false);
        setPendingStart(false);
    }, [stopRecording, stopSharing, disconnect]);

    const handleSendText = () => {
        if (!textInput.trim() || !isConnected) return;
        sendText(textInput.trim());
        setTextInput("");
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            handleSendText();
        }
    };

    return (
        <div className="flex flex-col h-full">
            <StatusBar
                isConnected={isConnected}
                mode="screen_share"
                sessionId={sessionId}
                isRecording={isRecording}
                isSharing={isSharing}
            />

            <div className="flex-1 flex flex-col overflow-hidden">
                <div className="flex-1 overflow-y-auto px-6 py-6 space-y-4">
                    {/* Landing state */}
                    {!isSessionActive && !pendingStart && messages.length === 0 && (
                        <div className="flex flex-col items-center justify-center h-full gap-6">
                            <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center shadow-2xl shadow-purple-500/20">
                                <svg className="w-10 h-10 text-black" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                                </svg>
                            </div>
                            <div className="text-center">
                                <h2 className="text-xl font-semibold mb-2">Share Your Screen with Gemini</h2>
                                <p className="text-sm text-gray-700 max-w-md">
                                    Start a live session to share your screen and talk with Gemini in real-time.
                                    It can see your screen and hear you simultaneously.
                                    <span className="block mt-2 text-purple-400">
                                        Speak while the model is talking to interrupt it.
                                    </span>
                                </p>
                            </div>
                            <button
                                onClick={startSession}
                                className="px-8 py-3 rounded-2xl bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 text-black font-medium transition-all shadow-lg shadow-purple-900/30 hover:shadow-purple-900/50"
                            >
                                Start Live Session
                            </button>
                        </div>
                    )}

                    {/* Connecting state */}
                    {pendingStart && !isSessionActive && (
                        <div className="flex justify-center py-8">
                            <div className="flex items-center gap-3 px-5 py-3 rounded-2xl bg-white border border-gray-200">
                                <div className="flex items-center gap-1.5">
                                    <span className="w-2 h-2 bg-purple-400 rounded-full animate-bounce [animation-delay:0ms]" />
                                    <span className="w-2 h-2 bg-purple-400 rounded-full animate-bounce [animation-delay:150ms]" />
                                    <span className="w-2 h-2 bg-purple-400 rounded-full animate-bounce [animation-delay:300ms]" />
                                </div>
                                <span className="text-sm text-gray-700">Connecting...</span>
                            </div>
                        </div>
                    )}

                    {/* Active session indicators */}
                    {isSessionActive && messages.length === 0 && !currentGeminiText && (
                        <div className="flex justify-center py-8">
                            <div className="flex items-center gap-3 px-5 py-3 rounded-2xl bg-white border border-gray-200">
                                <div className="flex items-center gap-1.5">
                                    <span className="w-2 h-2 rounded-full bg-purple-400 animate-pulse" />
                                    <span className="text-sm text-gray-700">Sharing screen</span>
                                </div>
                                <span className="text-gray-700">•</span>
                                <div className="flex items-center gap-1.5">
                                    <span className="w-2 h-2 rounded-full bg-red-400 animate-pulse" />
                                    <span className="text-sm text-gray-700">Listening</span>
                                </div>
                                <span className="text-gray-700">•</span>
                                <span className="text-sm text-gray-600">Speak to start</span>
                            </div>
                        </div>
                    )}

                    {/* Messages */}
                    {messages.map((msg) => (
                        <MessageBubble key={msg.id} message={msg} />
                    ))}

                    {currentGeminiText && (
                        <div className="flex justify-start">
                            <div className="max-w-[85%] px-4 py-3 rounded-2xl bg-gray-100/80 text-gray-900 rounded-bl-md border border-gray-200">
                                <p className="text-sm whitespace-pre-wrap">{currentGeminiText}</p>
                                <span className="inline-block w-1.5 h-4 bg-purple-400 animate-pulse ml-0.5" />
                            </div>
                        </div>
                    )}

                    {isGeminiSpeaking && !currentGeminiText && (
                        <div className="flex justify-start">
                            <div className="px-4 py-3 rounded-2xl bg-gray-100/80 rounded-bl-md border border-gray-200">
                                <div className="flex items-center gap-1.5">
                                    <span className="w-2 h-2 bg-purple-400 rounded-full animate-bounce [animation-delay:0ms]" />
                                    <span className="w-2 h-2 bg-purple-400 rounded-full animate-bounce [animation-delay:150ms]" />
                                    <span className="w-2 h-2 bg-purple-400 rounded-full animate-bounce [animation-delay:300ms]" />
                                </div>
                            </div>
                        </div>
                    )}

                    <div ref={messagesEndRef} />
                </div>

                {/* Input bar */}
                <div className="border-t border-blue-200 bg-blue-50/70 px-4 py-3">
                    <div className="flex items-end gap-2">
                        {/* Mic toggle */}
                        {isSessionActive && (
                            <button
                                onClick={isRecording ? stopRecording : startRecording}
                                className={`p-2.5 rounded-xl transition-colors ${isRecording
                                    ? "bg-red-600 text-black hover:bg-red-700"
                                    : "text-gray-700 hover:text-black hover:bg-gray-100"
                                    }`}
                                title={isRecording ? "Mute mic" : "Unmute mic"}
                            >
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4M12 15a3 3 0 003-3V5a3 3 0 00-6 0v7a3 3 0 003 3z" />
                                </svg>
                            </button>
                        )}

                        <div className="flex-1">
                            <textarea
                                value={textInput}
                                onChange={(e) => setTextInput(e.target.value)}
                                onKeyDown={handleKeyDown}
                                placeholder={isConnected ? "Type while talking…" : "Start a session first…"}
                                disabled={!isConnected}
                                rows={1}
                                className="w-full resize-none rounded-xl bg-white/80 border border-blue-200 px-4 py-2.5 text-sm text-black placeholder-gray-500 focus:outline-none focus:border-purple-500/70 disabled:opacity-30 transition-colors"
                            />
                        </div>

                        <button
                            onClick={handleSendText}
                            disabled={!isConnected || !textInput.trim()}
                            className="p-2.5 rounded-xl bg-purple-600 text-black hover:bg-purple-700 transition-colors disabled:opacity-30"
                        >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19V5m0 0l-7 7m7-7l7 7" />
                            </svg>
                        </button>

                        {isSessionActive && (
                            <button
                                onClick={stopSession}
                                className="p-2.5 rounded-xl bg-red-600 text-black hover:bg-red-700 transition-colors"
                                title="End session"
                            >
                                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                                    <rect x="6" y="6" width="12" height="12" rx="2" />
                                </svg>
                            </button>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}

function MessageBubble({ message }: { message: ChatMessage }) {
    const isUser = message.sender === "User";
    return (
        <div className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
            <div
                className={`max-w-[85%] px-4 py-2.5 rounded-2xl text-sm whitespace-pre-wrap ${isUser
                    ? "bg-purple-600 text-black rounded-br-md"
                    : "bg-gray-100/80 text-gray-900 rounded-bl-md border border-gray-200"
                    }`}
            >
                {message.text}
            </div>
        </div>
    );
}

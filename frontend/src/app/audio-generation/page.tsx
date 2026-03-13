"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { useGeminiWebSocket } from "@/hooks/useWebSocket";
import StatusBar from "@/components/status-bar";

export default function AudioGenerationPage() {
    const {
        isConnected,
        sessionId,
        ttsStatus,
        ttsWav,
        availableVoices,
        connect,
        disconnect,
        sendTTSRequest,
    } = useGeminiWebSocket("audio_gen");

    const [text, setText] = useState("");
    const [selectedVoice, setSelectedVoice] = useState("Puck");
    const [history, setHistory] = useState<Array<{ text: string; voice: string; wav: string; timestamp: Date }>>([]);
    const audioRef = useRef<HTMLAudioElement>(null);
    const lastAddedWavRef = useRef<string | null>(null);

    const voices = availableVoices.length > 0 ? availableVoices : ["Puck", "Charon", "Kore", "Fenrir", "Aoede"];

    const handleGenerate = useCallback(() => {
        if (!text.trim() || !isConnected) return;
        sendTTSRequest(text.trim(), selectedVoice);
    }, [text, isConnected, sendTTSRequest, selectedVoice]);

    // When TTS completes, add to history via useEffect (not during render)
    useEffect(() => {
        if (ttsStatus === "complete" && ttsWav && ttsWav !== lastAddedWavRef.current) {
            lastAddedWavRef.current = ttsWav;
            setHistory((prev) => [
                ...prev,
                { text: text.slice(0, 200), voice: selectedVoice, wav: ttsWav, timestamp: new Date() },
            ]);
        }
    }, [ttsStatus, ttsWav, text, selectedVoice]);

    const downloadWav = (wavBase64: string, filename: string) => {
        const byteString = atob(wavBase64);
        const ab = new ArrayBuffer(byteString.length);
        const ia = new Uint8Array(ab);
        for (let i = 0; i < byteString.length; i++) {
            ia[i] = byteString.charCodeAt(i);
        }
        const blob = new Blob([ab], { type: "audio/wav" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = filename;
        a.click();
        URL.revokeObjectURL(url);
    };

    return (
        <div className="flex flex-col h-full">
            <StatusBar
                isConnected={isConnected}
                mode="audio_gen"
                sessionId={sessionId}
                isGenerating={ttsStatus === "generating"}
            />

            <div className="flex-1 flex flex-col overflow-hidden">
                {!isConnected ? (
                    /* Landing state */
                    <div className="flex flex-col items-center justify-center h-full gap-6">
                        <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-500 flex items-center justify-center shadow-2xl shadow-amber-500/20">
                            <svg className="w-10 h-10 text-black" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3" />
                            </svg>
                        </div>
                        <div className="text-center">
                            <h2 className="text-xl font-semibold mb-2">Audio Generation</h2>
                            <p className="text-sm text-gray-700 max-w-md">
                                Convert your text into natural-sounding speech using Gemini.
                                Choose from multiple voices and download the generated audio.
                            </p>
                        </div>
                        <button
                            onClick={connect}
                            className="px-8 py-3 rounded-2xl bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 text-black font-medium transition-all shadow-lg shadow-amber-900/30 hover:shadow-amber-900/50"
                        >
                            Connect
                        </button>
                    </div>
                ) : (
                    /* Main TTS interface */
                    <div className="flex-1 overflow-y-auto p-6">
                        <div className="max-w-3xl mx-auto space-y-6">
                            {/* Input section */}
                            <div className="space-y-4">
                                <div>
                                    <label className="text-sm font-medium text-gray-800 mb-2 block">
                                        Enter text to convert to speech
                                    </label>
                                    <textarea
                                        value={text}
                                        onChange={(e) => setText(e.target.value)}
                                        placeholder="Type or paste your text here…"
                                        rows={8}
                                        className="w-full resize-none rounded-xl bg-white border border-gray-300 px-4 py-3 text-sm text-black placeholder-gray-400 focus:outline-none focus:border-amber-500/50 transition-colors"
                                    />
                                    <div className="flex justify-between mt-1">
                                        <span className="text-xs text-gray-600">{text.length} characters</span>
                                    </div>
                                </div>

                                {/* Voice selector + Generate button */}
                                <div className="flex items-end gap-3">
                                    <div className="flex-1">
                                        <label className="text-sm font-medium text-gray-800 mb-2 block">
                                            Voice
                                        </label>
                                        <select
                                            value={selectedVoice}
                                            onChange={(e) => setSelectedVoice(e.target.value)}
                                            className="w-full rounded-xl bg-white border border-gray-300 px-4 py-2.5 text-sm text-black focus:outline-none focus:border-amber-500/50 transition-colors appearance-none cursor-pointer"
                                        >
                                            {voices.map((v) => (
                                                <option key={v} value={v} className="bg-gray-100">
                                                    {v}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                    <button
                                        onClick={handleGenerate}
                                        disabled={!text.trim() || ttsStatus === "generating"}
                                        className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 text-black font-medium transition-all disabled:opacity-30 disabled:cursor-not-allowed flex items-center gap-2"
                                    >
                                        {ttsStatus === "generating" ? (
                                            <>
                                                <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                                                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                                                </svg>
                                                Generating…
                                            </>
                                        ) : (
                                            <>
                                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.828 14.828a4 4 0 01-5.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                                </svg>
                                                Generate
                                            </>
                                        )}
                                    </button>
                                </div>
                            </div>

                            {/* Current result */}
                            {ttsStatus === "complete" && ttsWav && (
                                <div className="rounded-2xl bg-white border border-gray-200 p-5 space-y-4">
                                    <div className="flex items-center justify-between">
                                        <h3 className="text-sm font-medium text-gray-800">Generated Audio</h3>
                                        <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-900/30 text-emerald-400">
                                            Complete
                                        </span>
                                    </div>
                                    <audio
                                        ref={audioRef}
                                        src={`data:audio/wav;base64,${ttsWav}`}
                                        controls
                                        className="w-full"
                                    />
                                    <button
                                        onClick={() => downloadWav(ttsWav, `gemini-tts-${Date.now()}.wav`)}
                                        className="text-sm text-amber-400 hover:text-amber-300 flex items-center gap-1.5 transition-colors"
                                    >
                                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                                        </svg>
                                        Download WAV
                                    </button>
                                </div>
                            )}

                            {/* History */}
                            {history.length > 0 && (
                                <div className="space-y-3">
                                    <h3 className="text-sm font-medium text-gray-700">History</h3>
                                    {history.map((item, i) => (
                                        <div
                                            key={i}
                                            className="rounded-xl bg-gray-100/30 border border-gray-200 p-4 space-y-3"
                                        >
                                            <div className="flex items-center justify-between">
                                                <span className="text-xs text-gray-600">
                                                    Voice: {item.voice} • {item.timestamp.toLocaleTimeString()}
                                                </span>
                                                <button
                                                    onClick={() => downloadWav(item.wav, `tts-${i + 1}.wav`)}
                                                    className="text-xs text-amber-400 hover:text-amber-300"
                                                >
                                                    Download
                                                </button>
                                            </div>
                                            <p className="text-xs text-gray-700 line-clamp-2">{item.text}</p>
                                            <audio
                                                src={`data:audio/wav;base64,${item.wav}`}
                                                controls
                                                className="w-full h-8"
                                            />
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {/* Disconnect */}
                {isConnected && (
                    <div className="border-t border-gray-200 bg-white/80 px-4 py-2 flex justify-end">
                        <button
                            onClick={disconnect}
                            className="text-xs text-red-400 hover:text-red-300 px-3 py-1 rounded-lg hover:bg-red-600/10 transition-colors"
                        >
                            Disconnect
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
}

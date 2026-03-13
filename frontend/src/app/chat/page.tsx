"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { useGeminiWebSocket, ChatMessage } from "@/hooks/useWebSocket";
import StatusBar from "@/components/status-bar";

export default function ChatPage() {
    const {
        isConnected,
        sessionId,
        messages,
        currentGeminiText,
        connect,
        disconnect,
        sendText,
    } = useGeminiWebSocket("chat");

    const [textInput, setTextInput] = useState("");
    const [selectedImages, setSelectedImages] = useState<Array<{ data: string; mime_type: string; preview: string }>>([]);
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [messages, currentGeminiText]);

    const handleSend = useCallback(() => {
        if ((!textInput.trim() && selectedImages.length === 0) || !isConnected) return;
        sendText(
            textInput.trim(),
            selectedImages.length > 0 ? selectedImages.map(i => ({ data: i.data, mime_type: i.mime_type })) : undefined
        );
        setTextInput("");
        setSelectedImages([]);
    }, [textInput, selectedImages, isConnected, sendText]);

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            handleSend();
        }
    };

    const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = e.target.files;
        if (!files) return;

        Array.from(files).forEach((file) => {
            const reader = new FileReader();
            reader.onload = () => {
                const dataUrl = reader.result as string;
                const base64 = dataUrl.split(",")[1];
                setSelectedImages((prev) => [
                    ...prev,
                    {
                        data: base64,
                        mime_type: file.type,
                        preview: dataUrl,
                    },
                ]);
            };
            reader.readAsDataURL(file);
        });

        // Reset file input
        if (fileInputRef.current) fileInputRef.current.value = "";
    };

    const removeImage = (index: number) => {
        setSelectedImages((prev) => prev.filter((_, i) => i !== index));
    };

    return (
        <div className="flex flex-col h-full">
            <StatusBar isConnected={isConnected} mode="chat" sessionId={sessionId} />

            <div className="flex-1 flex flex-col overflow-hidden">
                {/* Messages area */}
                <div className="flex-1 overflow-y-auto px-6 py-6 space-y-4">
                    {/* Landing state */}
                    {!isConnected && messages.length === 0 && (
                        <div className="flex flex-col items-center justify-center h-full gap-6">
                            <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-blue-500 to-cyan-500 flex items-center justify-center shadow-2xl shadow-blue-500/20">
                                <svg className="w-10 h-10 text-black" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                                </svg>
                            </div>
                            <div className="text-center">
                                <h2 className="text-xl font-semibold mb-2">Multimodal Chat</h2>
                                <p className="text-sm text-gray-700 max-w-md">
                                    Send text messages and images to Gemini. Get intelligent responses
                                    that understand both text and visual content.
                                </p>
                            </div>
                            <button
                                onClick={connect}
                                className="px-8 py-3 rounded-2xl bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-black font-medium transition-all shadow-lg shadow-blue-900/30 hover:shadow-blue-900/50"
                            >
                                Start Chat
                            </button>
                        </div>
                    )}

                    {/* Message list */}
                    {messages.map((msg) => (
                        <MessageBubble key={msg.id} message={msg} />
                    ))}

                    {/* Streaming Gemini text */}
                    {currentGeminiText && (
                        <div className="flex justify-start">
                            <div className="max-w-[85%] px-4 py-3 rounded-2xl bg-gray-100/80 text-gray-900 rounded-bl-md border border-gray-200">
                                <p className="text-sm whitespace-pre-wrap">{currentGeminiText}</p>
                                <span className="inline-block w-1.5 h-4 bg-blue-400 animate-pulse ml-0.5" />
                            </div>
                        </div>
                    )}

                    <div ref={messagesEndRef} />
                </div>

                {/* Image preview strip */}
                {selectedImages.length > 0 && (
                    <div className="px-6 py-2 border-t border-gray-200 flex gap-2 overflow-x-auto">
                        {selectedImages.map((img, i) => (
                            <div key={i} className="relative group flex-shrink-0">
                                <img
                                    src={img.preview}
                                    alt={`Upload ${i + 1}`}
                                    className="h-16 w-16 object-cover rounded-lg border border-gray-300"
                                />
                                <button
                                    onClick={() => removeImage(i)}
                                    className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-red-500 rounded-full text-black text-xs flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                                >
                                    ×
                                </button>
                            </div>
                        ))}
                    </div>
                )}

                {/* Input bar */}
                <div className="border-t border-blue-200 bg-blue-50/70 px-4 py-3">
                    <div className="flex items-end gap-2">
                        {/* Image upload */}
                        <input
                            ref={fileInputRef}
                            type="file"
                            accept="image/*"
                            multiple
                            className="hidden"
                            onChange={handleImageUpload}
                        />
                        <button
                            onClick={() => fileInputRef.current?.click()}
                            disabled={!isConnected}
                            className="p-2.5 rounded-xl text-gray-700 hover:text-black hover:bg-gray-100 transition-colors disabled:opacity-30"
                            title="Attach image"
                        >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                            </svg>
                        </button>

                        {/* Text input */}
                        <div className="flex-1">
                            <textarea
                                value={textInput}
                                onChange={(e) => setTextInput(e.target.value)}
                                onKeyDown={handleKeyDown}
                                placeholder={isConnected ? "Type a message…" : "Connect first…"}
                                disabled={!isConnected}
                                rows={1}
                                className="w-full resize-none rounded-xl bg-white/80 border border-blue-200 px-4 py-2.5 text-sm text-black placeholder-gray-500 focus:outline-none focus:border-blue-500/70 disabled:opacity-30 transition-colors"
                            />
                        </div>

                        {/* Send */}
                        <button
                            onClick={handleSend}
                            disabled={!isConnected || (!textInput.trim() && selectedImages.length === 0)}
                            className="p-2.5 rounded-xl bg-blue-600 text-black hover:bg-blue-700 transition-colors disabled:opacity-30"
                        >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19V5m0 0l-7 7m7-7l7 7" />
                            </svg>
                        </button>

                        {/* Disconnect */}
                        {isConnected && (
                            <button
                                onClick={disconnect}
                                className="p-2.5 rounded-xl bg-red-600/10 text-red-400 hover:bg-red-600/20 transition-colors"
                                title="Disconnect"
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
                className={`max-w-[85%] rounded-2xl text-sm ${isUser
                    ? "bg-blue-600 text-black rounded-br-md"
                    : "bg-gray-100/80 text-gray-900 rounded-bl-md border border-gray-200"
                    }`}
            >
                {/* Attached images */}
                {message.images && message.images.length > 0 && (
                    <div className="p-2 flex gap-2 flex-wrap">
                        {message.images.map((img, i) => (
                            <img
                                key={i}
                                src={`data:image/jpeg;base64,${img}`}
                                alt={`Attached ${i + 1}`}
                                className="h-32 rounded-lg object-cover"
                            />
                        ))}
                    </div>
                )}
                <div className="px-4 py-2.5">
                    <p className="whitespace-pre-wrap">{message.text}</p>
                </div>
            </div>
        </div>
    );
}

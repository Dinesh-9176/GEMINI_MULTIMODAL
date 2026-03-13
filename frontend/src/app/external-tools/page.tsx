"use client";

import { useState, useRef, useEffect } from "react";
import { useGeminiWebSocket, ChatMessage, ToolCall } from "@/hooks/useWebSocket";
import StatusBar from "@/components/status-bar";

export default function ExternalToolsPage() {
    const {
        isConnected,
        sessionId,
        messages,
        currentGeminiText,
        toolCalls,
        toolsInfo,
        connect,
        disconnect,
        sendText,
    } = useGeminiWebSocket("tools");

    const [textInput, setTextInput] = useState("");
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const [showToolsPanel, setShowToolsPanel] = useState(true);

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [messages, currentGeminiText, toolCalls]);

    const handleSend = () => {
        if (!textInput.trim() || !isConnected) return;
        sendText(textInput.trim());
        setTextInput("");
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            handleSend();
        }
    };

    const tools = toolsInfo.length > 0
        ? toolsInfo
        : [
            { name: "get_weather", description: "Get current weather for a city", parameters: ["city"] },
            { name: "search_web", description: "Search the web for information", parameters: ["query"] },
            { name: "get_current_time", description: "Get current date/time in a timezone", parameters: ["utc_offset"] },
            { name: "calculate", description: "Evaluate a math expression", parameters: ["expression"] },
        ];

    return (
        <div className="flex flex-col h-full">
            <StatusBar isConnected={isConnected} mode="tools" sessionId={sessionId} />

            <div className="flex-1 flex overflow-hidden">
                {/* Main content */}
                <div className="flex-1 flex flex-col overflow-hidden">
                    <div className="flex-1 overflow-y-auto px-6 py-6 space-y-4">
                        {/* Landing state */}
                        {!isConnected && messages.length === 0 && (
                            <div className="flex flex-col items-center justify-center h-full gap-6">
                                <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-500 flex items-center justify-center shadow-2xl shadow-emerald-500/20">
                                    <svg className="w-10 h-10 text-black" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M11.42 15.17l-5.3 5.3a2.1 2.1 0 01-2.98 0 2.1 2.1 0 010-2.98l5.3-5.3m2.98 2.98l5.3-5.3a2.1 2.1 0 000-2.98 2.1 2.1 0 00-2.98 0l-5.3 5.3m2.98 2.98l-2.98-2.98" />
                                    </svg>
                                </div>
                                <div className="text-center">
                                    <h2 className="text-xl font-semibold mb-2">External Tools</h2>
                                    <p className="text-sm text-gray-700 max-w-md">
                                        Ask Gemini questions that require external data. It will automatically
                                        call the right tools to fetch information and give you a comprehensive answer.
                                    </p>
                                </div>
                                <button
                                    onClick={connect}
                                    className="px-8 py-3 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-black font-medium transition-all shadow-lg shadow-emerald-900/30 hover:shadow-emerald-900/50"
                                >
                                    Connect
                                </button>
                            </div>
                        )}

                        {/* Messages & tool calls */}
                        {messages.map((msg, idx) => (
                            <div key={msg.id}>
                                <MessageBubble message={msg} />

                                {/* Show tool calls that happened before this Gemini response */}
                                {msg.sender === "Gemini" && (
                                    <ToolCallChain
                                        calls={toolCalls.filter(
                                            (tc) =>
                                                // Show tool calls that came during this exchange
                                                toolCalls.indexOf(tc) >= 0
                                        )}
                                    />
                                )}
                            </div>
                        ))}

                        {/* Active tool calls (before final response) */}
                        {toolCalls.length > 0 && !messages.some(m => m.sender === "Gemini" && messages.indexOf(m) === messages.length - 1) && (
                            <ToolCallChain calls={toolCalls} />
                        )}

                        {currentGeminiText && (
                            <div className="flex justify-start">
                                <div className="max-w-[85%] px-4 py-3 rounded-2xl bg-gray-100/80 text-gray-900 rounded-bl-md border border-gray-200">
                                    <p className="text-sm whitespace-pre-wrap">{currentGeminiText}</p>
                                    <span className="inline-block w-1.5 h-4 bg-emerald-400 animate-pulse ml-0.5" />
                                </div>
                            </div>
                        )}

                        <div ref={messagesEndRef} />
                    </div>

                    {/* Input bar */}
                    <div className="border-t border-blue-200 bg-blue-50/70 px-4 py-3">
                        <div className="flex items-end gap-2">
                            <div className="flex-1">
                                <textarea
                                    value={textInput}
                                    onChange={(e) => setTextInput(e.target.value)}
                                    onKeyDown={handleKeyDown}
                                    placeholder={
                                        isConnected
                                            ? "Ask something… e.g. 'What's the weather in Tokyo?'"
                                            : "Connect first…"
                                    }
                                    disabled={!isConnected}
                                    rows={1}
                                    className="w-full resize-none rounded-xl bg-white/80 border border-blue-200 px-4 py-2.5 text-sm text-black placeholder-gray-500 focus:outline-none focus:border-emerald-500/70 disabled:opacity-30 transition-colors"
                                />
                            </div>

                            <button
                                onClick={handleSend}
                                disabled={!isConnected || !textInput.trim()}
                                className="p-2.5 rounded-xl bg-emerald-600 text-black hover:bg-emerald-700 transition-colors disabled:opacity-30"
                            >
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19V5m0 0l-7 7m7-7l7 7" />
                                </svg>
                            </button>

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

                            {/* Toggle tools panel */}
                            <button
                                onClick={() => setShowToolsPanel(!showToolsPanel)}
                                className={`p-2.5 rounded-xl transition-colors ${showToolsPanel
                                    ? "bg-emerald-600/20 text-emerald-400"
                                    : "text-gray-700 hover:text-black hover:bg-gray-100"
                                    }`}
                                title="Toggle available tools panel"
                            >
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 6h16M4 12h16M4 18h16" />
                                </svg>
                            </button>
                        </div>
                    </div>
                </div>

                {/* Available tools panel */}
                {showToolsPanel && isConnected && (
                    <div className="w-72 border-l border-gray-200 bg-white/30 overflow-y-auto p-4 space-y-3">
                        <h3 className="text-sm font-semibold text-gray-800 px-1">Available Tools</h3>
                        {tools.map((tool, i) => (
                            <div
                                key={i}
                                className="rounded-xl bg-gray-100/40 border border-gray-200 p-3 space-y-2"
                            >
                                <div className="flex items-center gap-2">
                                    <span className="w-2 h-2 rounded-full bg-emerald-400" />
                                    <span className="text-sm font-medium text-gray-200">
                                        {tool.name as string}
                                    </span>
                                </div>
                                <p className="text-xs text-gray-600">{tool.description as string}</p>
                                <div className="flex flex-wrap gap-1">
                                    {(tool.parameters as string[])?.map((param: string) => (
                                        <span
                                            key={param}
                                            className="text-[10px] px-1.5 py-0.5 rounded bg-gray-700/50 text-gray-700 font-mono"
                                        >
                                            {param}
                                        </span>
                                    ))}
                                </div>
                            </div>
                        ))}
                    </div>
                )}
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
                    ? "bg-emerald-600 text-black rounded-br-md"
                    : "bg-gray-100/80 text-gray-900 rounded-bl-md border border-gray-200"
                    }`}
            >
                {message.text}
            </div>
        </div>
    );
}

function ToolCallChain({ calls }: { calls: ToolCall[] }) {
    if (calls.length === 0) return null;

    return (
        <div className="ml-4 my-3 space-y-2">
            {calls.map((tc, i) => (
                <div
                    key={i}
                    className="rounded-xl bg-emerald-900/10 border border-emerald-800/30 p-3 space-y-2"
                >
                    <div className="flex items-center gap-2">
                        <svg className="w-3.5 h-3.5 text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                        </svg>
                        <span className="text-xs font-semibold text-emerald-400">
                            Step {tc.step}: {tc.function_name}
                        </span>
                    </div>
                    <div className="text-[11px] font-mono text-gray-600">
                        <div>
                            <span className="text-gray-600">Args:</span>{" "}
                            {JSON.stringify(tc.arguments)}
                        </div>
                        {tc.result != null ? (
                            <div className="mt-1">
                                <span className="text-gray-600">Result:</span>{" "}
                                <span className="text-gray-700">
                                    {JSON.stringify(tc.result).slice(0, 200)}
                                </span>
                            </div>
                        ) : null}
                    </div>
                </div>
            ))}
        </div>
    );
}

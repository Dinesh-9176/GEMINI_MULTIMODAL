"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useEffect } from "react";
import { getSessionHistory, clearSessionHistory, SessionRecord } from "@/lib/sessionHistory";

const NAV_ITEMS = [
    {
        href: "/chat",
        label: "Chat",
        icon: (
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
            </svg>
        ),
        description: "Text & Image Chat",
    },
    {
        href: "/screen-share",
        label: "Screen Share",
        icon: (
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
            </svg>
        ),
        description: "Live Screen + Voice",
    },
    {
        href: "/audio-generation",
        label: "Audio Gen",
        icon: (
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3" />
            </svg>
        ),
        description: "Text to Speech",
    },
    {
        href: "/external-tools",
        label: "Tools",
        icon: (
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M11.42 15.17l-5.3 5.3a2.1 2.1 0 01-2.98 0 2.1 2.1 0 010-2.98l5.3-5.3m2.98 2.98l5.3-5.3a2.1 2.1 0 000-2.98 2.1 2.1 0 00-2.98 0l-5.3 5.3m2.98 2.98l-2.98-2.98" />
            </svg>
        ),
        description: "Function Calling",
    },
];

const MODE_COLORS: Record<string, string> = {
    chat: "text-blue-400",
    screen_share: "text-purple-400",
    audio_gen: "text-amber-400",
    tools: "text-emerald-400",
};

const MODE_LABELS: Record<string, string> = {
    chat: "Chat",
    screen_share: "Screen",
    audio_gen: "Audio",
    tools: "Tools",
};

const MODE_ROUTES: Record<string, string> = {
    chat: "/chat",
    screen_share: "/screen-share",
    audio_gen: "/audio-generation",
    tools: "/external-tools",
};

function formatTime(iso: string): string {
    try {
        return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    } catch {
        return "";
    }
}

function formatDate(iso: string): string {
    try {
        const d = new Date(iso);
        const today = new Date();
        if (d.toDateString() === today.toDateString()) return "Today";
        const yesterday = new Date(today);
        yesterday.setDate(yesterday.getDate() - 1);
        if (d.toDateString() === yesterday.toDateString()) return "Yesterday";
        return d.toLocaleDateString([], { month: "short", day: "numeric" });
    } catch {
        return "";
    }
}

export default function Sidebar() {
    const pathname = usePathname();
    const [sessions, setSessions] = useState<SessionRecord[]>([]);
    const [showHistory, setShowHistory] = useState(true);

    // Refresh session history on mount and periodically
    useEffect(() => {
        setSessions(getSessionHistory());
        const interval = setInterval(() => {
            setSessions(getSessionHistory());
        }, 3000);
        return () => clearInterval(interval);
    }, []);

    const handleClearHistory = () => {
        clearSessionHistory();
        setSessions([]);
    };

    return (
        <aside className="w-64 h-screen flex flex-col border-r border-blue-200/50 bg-blue-50/80 backdrop-blur-xl">
            {/* Header */}
            <div className="flex items-center gap-3 px-5 py-5 border-b border-blue-200/50">
                <div>
                    <h1 className="text-sm font-semibold text-blue-900 tracking-tight">Gemini Studio</h1>
                    <p className="text-[10px] text-blue-700/60 uppercase tracking-widest">Multimodal AI</p>
                </div>
            </div>

            {/* Navigation */}
            <nav className="px-3 py-4 space-y-1">
                {NAV_ITEMS.map((item) => {
                    const isActive = pathname === item.href;
                    return (
                        <Link
                            key={item.href}
                            href={item.href}
                            className={`
                group flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition-all duration-200
                ${isActive
                                    ? "bg-gradient-to-r from-blue-600/20 to-purple-600/20 text-black shadow-sm border border-gray-300"
                                    : "text-gray-700 hover:text-black hover:bg-blue-900/5"
                                }
              `}
                        >
                            <span
                                className={`flex-shrink-0 transition-colors ${isActive ? "text-blue-400" : "text-gray-600 group-hover:text-gray-800"
                                    }`}
                            >
                                {item.icon}
                            </span>
                            <div className="min-w-0">
                                <div className="font-medium truncate">{item.label}</div>
                                <div
                                    className={`text-[10px] truncate ${isActive ? "text-gray-700" : "text-gray-600"
                                        }`}
                                >
                                    {item.description}
                                </div>
                            </div>
                            {isActive && (
                                <span className="ml-auto w-1.5 h-1.5 rounded-full bg-blue-400 shadow-sm shadow-blue-400/50" />
                            )}
                        </Link>
                    );
                })}
            </nav>

            {/* Session History */}
            <div className="flex-1 flex flex-col min-h-0 border-t border-blue-200/50">
                <div className="flex items-center justify-between px-4 py-2.5">
                    <button
                        onClick={() => setShowHistory(!showHistory)}
                        className="flex items-center gap-1.5 text-[11px] font-semibold text-blue-800/60 uppercase tracking-wider hover:text-blue-800/80 transition-colors"
                    >
                        <svg
                            className={`w-3 h-3 transition-transform ${showHistory ? "rotate-0" : "-rotate-90"}`}
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                        >
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                        </svg>
                        Recent Sessions
                    </button>
                    {sessions.length > 0 && showHistory && (
                        <button
                            onClick={handleClearHistory}
                            className="text-[10px] text-blue-600/60 hover:text-red-400 transition-colors"
                            title="Clear history"
                        >
                            Clear
                        </button>
                    )}
                </div>

                {showHistory && (
                    <div className="flex-1 overflow-y-auto px-3 pb-3 space-y-1">
                        {sessions.length === 0 ? (
                            <p className="text-[11px] text-blue-800/50 px-2 py-2">No sessions yet</p>
                        ) : (
                            sessions.map((s) => (
                                <Link
                                    key={s.id}
                                    href={MODE_ROUTES[s.mode] || "/chat"}
                                    className="block px-3 py-2 rounded-lg hover:bg-blue-900/5 transition-colors"
                                >
                                    <div className="flex items-center gap-2">
                                        <span className={`text-[10px] font-semibold ${MODE_COLORS[s.mode] || "text-gray-700"}`}>
                                            {MODE_LABELS[s.mode] || s.mode}
                                        </span>
                                        <span className="text-[10px] font-mono text-blue-800/50">
                                            {s.id}
                                        </span>
                                    </div>
                                    <div className="flex items-center gap-2 mt-0.5">
                                        <span className="text-[10px] text-blue-800/50">
                                            {formatDate(s.startedAt)} {formatTime(s.startedAt)}
                                        </span>
                                        <span className="text-[10px] text-blue-800/30">·</span>
                                        <span className="text-[10px] text-blue-800/50">
                                            {s.messageCount} msg{s.messageCount !== 1 ? "s" : ""}
                                        </span>
                                    </div>
                                </Link>
                            ))
                        )}
                    </div>
                )}
            </div>

            {/* Footer */}
            <div className="px-4 py-3 border-t border-blue-200/50">
                <p className="text-[10px] text-blue-800/60 text-center">
                    Powered by Gemini 2.5 Flash
                </p>
            </div>
        </aside>
    );
}

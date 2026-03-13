"use client";

interface StatusBarProps {
    isConnected: boolean;
    mode?: string;
    sessionId?: string | null;
    isRecording?: boolean;
    isSharing?: boolean;
    isGenerating?: boolean;
}

export default function StatusBar({
    isConnected,
    mode,
    sessionId,
    isRecording,
    isSharing,
    isGenerating,
}: StatusBarProps) {
    return (
        <div className="flex items-center gap-3 px-4 py-2 border-b border-gray-200 bg-white/90 backdrop-blur-sm text-xs shadow-sm">
            {/* Connection status */}
            <div className="flex items-center gap-1.5">
                <span
                    className={`w-2 h-2 rounded-full ${isConnected
                        ? "bg-emerald-400 shadow-sm shadow-emerald-400/50"
                        : "bg-gray-600"
                        }`}
                />
                <span className={isConnected ? "text-emerald-600 font-medium" : "text-black font-medium"}>
                    {isConnected ? "Connected" : "Disconnected"}
                </span>
            </div>

            {mode && (
                <>
                    <span className="text-black">•</span>
                    <span className="text-black capitalize font-medium">{mode.replace("_", " ")}</span>
                </>
            )}

            {/* Session ID */}
            {sessionId && (
                <>
                    <span className="text-black">•</span>
                    <span className="font-mono text-black font-medium">
                        session: {sessionId}
                    </span>
                </>
            )}

            {/* Spacer to push badges right */}
            <div className="flex-1" />

            {isRecording && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-900/30 text-red-400">
                    <span className="w-1.5 h-1.5 rounded-full bg-red-400 animate-pulse" />
                    Mic
                </span>
            )}

            {isSharing && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-purple-900/30 text-purple-400">
                    <span className="w-1.5 h-1.5 rounded-full bg-purple-400 animate-pulse" />
                    Screen
                </span>
            )}

            {isGenerating && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-900/30 text-amber-400">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
                    Generating
                </span>
            )}
        </div>
    );
}

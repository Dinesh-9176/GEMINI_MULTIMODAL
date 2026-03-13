/**
 * Session history persistence via localStorage.
 * Tracks past sessions across page reloads.
 */

export interface SessionRecord {
  id: string;
  mode: string;
  startedAt: string;
  endedAt: string;
  messageCount: number;
}

const STORAGE_KEY = "gemini_session_history";
const MAX_RECORDS = 20;

export function getSessionHistory(): SessionRecord[] {
  if (typeof window === "undefined") return [];
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
  } catch {
    return [];
  }
}

export function saveSession(record: SessionRecord): void {
  if (typeof window === "undefined") return;
  const history = getSessionHistory();

  // Don't duplicate
  if (history.some((s) => s.id === record.id)) return;

  history.unshift(record);
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify(history.slice(0, MAX_RECORDS))
  );
}

export function clearSessionHistory(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(STORAGE_KEY);
}

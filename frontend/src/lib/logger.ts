/**
 * Client-side structured logger.
 * Outputs to console with colored prefixes and maintains an in-memory ring buffer.
 */

type LogLevel = "debug" | "info" | "warn" | "error";

interface LogEntry {
  timestamp: string;
  level: LogLevel;
  module: string;
  message: string;
  data?: unknown;
}

const MAX_BUFFER = 500;
const buffer: LogEntry[] = [];

const LEVEL_STYLES: Record<LogLevel, string> = {
  debug: "color: #8B8B8B",
  info: "color: #4CAF50; font-weight: bold",
  warn: "color: #FF9800; font-weight: bold",
  error: "color: #F44336; font-weight: bold",
};

const LEVEL_LABELS: Record<LogLevel, string> = {
  debug: "DBG",
  info: "INF",
  warn: "WRN",
  error: "ERR",
};

function createEntry(
  level: LogLevel,
  module: string,
  message: string,
  data?: unknown
): LogEntry {
  const entry: LogEntry = {
    timestamp: new Date().toISOString(),
    level,
    module,
    message,
    data,
  };

  // Ring buffer
  buffer.push(entry);
  if (buffer.length > MAX_BUFFER) buffer.shift();

  return entry;
}

function logToConsole(entry: LogEntry): void {
  const prefix = `%c[${entry.timestamp.slice(11, 19)}] [${LEVEL_LABELS[entry.level]}] [${entry.module}]`;
  const style = LEVEL_STYLES[entry.level];

  if (entry.data !== undefined) {
    console[entry.level === "debug" ? "debug" : entry.level](
      prefix,
      style,
      entry.message,
      entry.data
    );
  } else {
    console[entry.level === "debug" ? "debug" : entry.level](
      prefix,
      style,
      entry.message
    );
  }
}

export function createLogger(module: string) {
  return {
    debug(message: string, data?: unknown) {
      logToConsole(createEntry("debug", module, message, data));
    },
    info(message: string, data?: unknown) {
      logToConsole(createEntry("info", module, message, data));
    },
    warn(message: string, data?: unknown) {
      logToConsole(createEntry("warn", module, message, data));
    },
    error(message: string, data?: unknown) {
      logToConsole(createEntry("error", module, message, data));
    },
  };
}

/** Get the log buffer for debug panel display */
export function getLogBuffer(): ReadonlyArray<LogEntry> {
  return buffer;
}

/** Clear the log buffer */
export function clearLogBuffer(): void {
  buffer.length = 0;
}

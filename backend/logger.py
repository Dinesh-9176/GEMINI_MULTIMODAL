"""
Structured logging with console (colored) and rotating file handlers.
Log files are stored in backend/logs/ and rotated daily.
"""

import logging
import sys
from logging.handlers import TimedRotatingFileHandler
from config import LOG_LEVEL, LOG_DIR

# Ensure log directory exists
LOG_DIR.mkdir(parents=True, exist_ok=True)

# ── Formatters ────────────────────────────────────────────────
_CONSOLE_FMT = "%(asctime)s │ %(levelname)-8s │ %(name)-22s │ %(message)s"
_FILE_FMT = "%(asctime)s | %(levelname)-8s | %(name)s | %(message)s"
_DATE_FMT = "%Y-%m-%d %H:%M:%S"

# Color codes for console output
_COLORS = {
    "DEBUG": "\033[36m",     # Cyan
    "INFO": "\033[32m",      # Green
    "WARNING": "\033[33m",   # Yellow
    "ERROR": "\033[31m",     # Red
    "CRITICAL": "\033[35m",  # Magenta
}
_RESET = "\033[0m"


class _ColorFormatter(logging.Formatter):
    """Adds ANSI colors to console log output."""

    def format(self, record: logging.LogRecord) -> str:
        color = _COLORS.get(record.levelname, "")
        record.levelname = f"{color}{record.levelname}{_RESET}"
        return super().format(record)


# ── Shared handlers (created once) ────────────────────────────
_console_handler = logging.StreamHandler(sys.stdout)
_console_handler.setFormatter(_ColorFormatter(_CONSOLE_FMT, datefmt=_DATE_FMT))

_file_handler = TimedRotatingFileHandler(
    filename=LOG_DIR / "server.log",
    when="midnight",
    interval=1,
    backupCount=30,
    encoding="utf-8",
)
_file_handler.setFormatter(logging.Formatter(_FILE_FMT, datefmt=_DATE_FMT))

_level = getattr(logging, LOG_LEVEL.upper(), logging.DEBUG)


def get_logger(name: str) -> logging.Logger:
    """Return a named logger with console + file handlers."""
    logger = logging.getLogger(name)
    if not logger.handlers:
        logger.setLevel(_level)
        logger.addHandler(_console_handler)
        logger.addHandler(_file_handler)
        logger.propagate = False
    return logger

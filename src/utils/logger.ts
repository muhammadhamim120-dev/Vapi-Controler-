import { LogLevel } from '../config';

/**
 * Minimal, dependency-free leveled logger.
 *
 * Why not a library (winston/pino)? For a focused CLI tool this keeps the
 * dependency surface small and the output predictable. It still supports
 * level filtering, timestamps, and structured metadata — enough to satisfy
 * the "log every API request" requirement cleanly.
 */

// Numeric severity so we can compare "is this message important enough to print?"
const LEVEL_WEIGHT: Record<LogLevel, number> = {
  error: 0,
  warn: 1,
  info: 2,
  debug: 3,
};

// ANSI colors for readable terminal output.
const COLORS: Record<LogLevel, string> = {
  error: '\x1b[31m', // red
  warn: '\x1b[33m', // yellow
  info: '\x1b[36m', // cyan
  debug: '\x1b[90m', // gray
};
const RESET = '\x1b[0m';

class Logger {
  // Default to `info`; overridden by the app once config is loaded.
  private threshold: LogLevel = 'info';

  // Where log lines go. Defaults to stdout (fine for the CLI). The MCP server
  // switches this to stderr, because stdout there is reserved for the JSON-RPC
  // protocol and any stray log line would corrupt the stream.
  private useStderr = false;

  setLevel(level: LogLevel): void {
    this.threshold = level;
  }

  /** Route all log output to stderr instead of stdout. */
  setStderr(value: boolean): void {
    this.useStderr = value;
  }

  private shouldLog(level: LogLevel): boolean {
    return LEVEL_WEIGHT[level] <= LEVEL_WEIGHT[this.threshold];
  }

  private write(level: LogLevel, message: string, meta?: unknown): void {
    if (!this.shouldLog(level)) return;

    const timestamp = new Date().toISOString();
    const tag = `${COLORS[level]}${level.toUpperCase().padEnd(5)}${RESET}`;
    let line = `${timestamp} ${tag} ${message}`;

    if (meta !== undefined) {
      // Pretty-print metadata objects so requests/responses are readable.
      const rendered = typeof meta === 'string' ? meta : safeStringify(meta);
      line += ` ${rendered}`;
    }

    const stream = this.useStderr ? process.stderr : process.stdout;
    stream.write(line + '\n');
  }

  error(message: string, meta?: unknown): void {
    this.write('error', message, meta);
  }

  warn(message: string, meta?: unknown): void {
    this.write('warn', message, meta);
  }

  info(message: string, meta?: unknown): void {
    this.write('info', message, meta);
  }

  debug(message: string, meta?: unknown): void {
    this.write('debug', message, meta);
  }
}

/** JSON.stringify that never throws on circular structures. */
function safeStringify(value: unknown): string {
  const seen = new WeakSet();
  try {
    return JSON.stringify(
      value,
      (_key, val) => {
        if (typeof val === 'object' && val !== null) {
          if (seen.has(val)) return '[Circular]';
          seen.add(val);
        }
        return val;
      },
      2,
    );
  } catch {
    return String(value);
  }
}

// Shared singleton used everywhere in the app.
export const logger = new Logger();

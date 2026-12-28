/** Tiny structured logger: one JSON line per event on stdout/stderr. */
export type LogLevel = 'silent' | 'error' | 'info' | 'debug';

const rank: Record<LogLevel, number> = { silent: 0, error: 1, info: 2, debug: 3 };

export interface Logger {
  error(msg: string, fields?: Record<string, unknown>): void;
  info(msg: string, fields?: Record<string, unknown>): void;
  debug(msg: string, fields?: Record<string, unknown>): void;
}

/** Field names whose values are never written to a log. */
const SECRET_KEY =
  /^(.*_)?(token|access_token|refresh_token|password|secret|otp|code|authorization|apikey|api_key|cookie)$/i;

/** Secrets inside text: link tokens (`token=...`, `#token=...`), bearer tokens, JWTs. */
const SECRET_TEXT: [RegExp, string][] = [
  [/([?#&]token=)[^&\s"']+/gi, '$1[redacted]'],
  [/\b(Bearer\s+)[A-Za-z0-9._~+/=-]+/gi, '$1[redacted]'],
  [/\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, '[redacted-jwt]'],
];

/**
 * Log lines never carry secrets: values of secret-looking fields are replaced, and tokens
 * inside text are masked (a safety net: callers should not pass them in the first place).
 */
export function redact(value: unknown, key = '', depth = 0): unknown {
  if (key && SECRET_KEY.test(key)) return '[redacted]';
  if (typeof value === 'string') {
    return SECRET_TEXT.reduce((s, [re, to]) => s.replace(re, to), value);
  }
  if (depth > 5 || value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map((v) => redact(v, '', depth + 1));
  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>).map(([k, v]) => [k, redact(v, k, depth + 1)]),
  );
}

export function createLogger(level: LogLevel): Logger {
  const emit =
    (at: Exclude<LogLevel, 'silent'>) =>
    (msg: string, fields: Record<string, unknown> = {}) => {
      if (rank[at] > rank[level]) return;
      const line = JSON.stringify({
        level: at,
        time: new Date().toISOString(),
        msg: redact(msg),
        ...(redact(fields) as Record<string, unknown>),
      });
      if (at === 'error') console.error(line);
      else console.log(line);
    };
  return { error: emit('error'), info: emit('info'), debug: emit('debug') };
}

export const silentLogger: Logger = createLogger('silent');

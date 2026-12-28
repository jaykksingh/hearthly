import { isIP } from "node:net";

/**
 * How many proxies in front of this app append to X-Forwarded-For (each adds the address it
 * received the request from, on the right). Vercel, Render, nginx and most load balancers
 * are one hop. With N trusted hops, the client's IP is the Nth entry from the right;
 * everything further left was sent by the client itself and can be anything.
 *
 * X-Real-IP is never used: unless your own proxy overwrites it, the client sets it.
 */
export const TRUSTED_PROXY_COUNT = Math.max(
  1,
  Number.parseInt(process.env.TRUSTED_PROXY_COUNT ?? "1", 10) || 1,
);

/** The browser's IP for a request, or null when it cannot be told reliably. */
export function clientIpFrom(
  headers: Headers,
  hops: number = TRUSTED_PROXY_COUNT,
): string | null {
  const chain = (headers.get("x-forwarded-for") ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const candidate = chain[chain.length - hops];
  if (!candidate) return null;
  const ip = stripPort(candidate);
  return isIP(ip) ? ip : null;
}

/** "203.0.113.5:443" -> "203.0.113.5", "[2001:db8::1]:443" -> "2001:db8::1", "::ffff:1.2.3.4" -> "1.2.3.4". */
function stripPort(value: string): string {
  const bracketed = /^\[([^\]]+)\](?::\d+)?$/.exec(value);
  if (bracketed) return bracketed[1];
  const v4WithPort = /^(\d{1,3}(?:\.\d{1,3}){3}):\d+$/.exec(value);
  if (v4WithPort) return v4WithPort[1];
  return value.toLowerCase().startsWith("::ffff:") && isIP(value.slice(7)) === 4
    ? value.slice(7)
    : value;
}

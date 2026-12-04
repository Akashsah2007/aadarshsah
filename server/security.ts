import { createHash, createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import type { IncomingMessage } from "node:http";
import { appSecret, get, run } from "./db";

/* ---------- Request info ---------- */

function header(req: IncomingMessage, name: string): string {
  const v = req.headers[name];
  return (Array.isArray(v) ? v[0] : v) ?? "";
}

/**
 * The visitor's address. Express's req.ip only believes X-Forwarded-For when
 * TRUST_PROXY says the site sits behind a proxy, so the header can't be forged
 * to dodge rate limits.
 */
export function clientInfo(req: IncomingMessage): { ip: string; userAgent: string } {
  const ip = (req as IncomingMessage & { ip?: string }).ip || req.socket.remoteAddress || "local";
  return { ip, userAgent: header(req, "user-agent") };
}

/** A keyed hash of the visitor's address — stored with enquiries instead of the address itself. */
export async function ipHash(ip: string): Promise<string> {
  return createHmac("sha256", await appSecret()).update(ip).digest("hex").slice(0, 32);
}

/* ---------- Fixed-window rate limiting, stored in the database ---------- */

export async function rateLimit(key: string, limit: number, windowMs: number): Promise<{ ok: boolean; retryAfterSec: number }> {
  const now = Date.now();
  const row = await get<{ count: number; reset_at: number }>("SELECT count, reset_at FROM rate_limits WHERE key = ?", key);
  if (!row || row.reset_at <= now) {
    await run(
      "INSERT INTO rate_limits (key, count, reset_at) VALUES (?, 1, ?) ON CONFLICT(key) DO UPDATE SET count = 1, reset_at = excluded.reset_at",
      key,
      now + windowMs
    );
    if (Math.random() < 0.02) await run("DELETE FROM rate_limits WHERE reset_at < ?", now);
    return { ok: true, retryAfterSec: 0 };
  }
  if (row.count >= limit) return { ok: false, retryAfterSec: Math.ceil((row.reset_at - now) / 1000) };
  await run("UPDATE rate_limits SET count = count + 1 WHERE key = ?", key);
  return { ok: true, retryAfterSec: 0 };
}

export async function clearRateLimit(key: string) {
  await run("DELETE FROM rate_limits WHERE key = ?", key);
}

/** How many times `key` has been hit in its current window (without counting this call). */
export async function peekRateLimit(key: string): Promise<number> {
  const row = await get<{ count: number; reset_at: number }>("SELECT count, reset_at FROM rate_limits WHERE key = ?", key);
  return row && row.reset_at > Date.now() ? row.count : 0;
}

/* ---------- Passwords (scrypt) ---------- */

export function hashPassword(password: string): string {
  const salt = randomBytes(16);
  const hash = scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 });
  return `scrypt$${salt.toString("base64")}$${hash.toString("base64")}`;
}

export function verifyPasswordHash(password: string, stored: string): boolean {
  const [scheme, saltB64, hashB64] = stored.split("$");
  if (scheme !== "scrypt" || !saltB64 || !hashB64) return false;
  const expected = Buffer.from(hashB64, "base64");
  const actual = scryptSync(password, Buffer.from(saltB64, "base64"), expected.length, { N: 16384, r: 8, p: 1 });
  return timingSafeEqual(actual, expected);
}

/** Constant-time string comparison that doesn't leak length. */
export function safeEqual(a: string, b: string): boolean {
  const ha = createHash("sha256").update(a).digest();
  const hb = createHash("sha256").update(b).digest();
  return timingSafeEqual(ha, hb);
}

export function sha256(input: string): string {
  return createHash("sha256").update(input).digest("hex");
}

/* ---------- Signed form timestamp (spam protection) ---------- */

export async function issueFormToken(): Promise<string> {
  const ts = Date.now().toString(36);
  const sig = createHmac("sha256", await appSecret()).update(`form:${ts}`).digest("base64url").slice(0, 24);
  return `${ts}.${sig}`;
}

/** Valid when correctly signed, at least `minMs` old and younger than two days. */
export async function checkFormToken(token: string, minMs = 2500): Promise<"ok" | "too-fast" | "invalid"> {
  const [ts, sig] = token.split(".");
  if (!ts || !sig) return "invalid";
  const expected = createHmac("sha256", await appSecret()).update(`form:${ts}`).digest("base64url").slice(0, 24);
  if (!safeEqual(sig, expected)) return "invalid";
  const age = Date.now() - parseInt(ts, 36);
  if (!Number.isFinite(age) || age > 2 * 24 * 3600 * 1000 || age < -60_000) return "invalid";
  if (age < minMs) return "too-fast";
  return "ok";
}

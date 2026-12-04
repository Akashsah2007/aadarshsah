import type { Request, Response, NextFunction } from "express";
import { randomBytes } from "node:crypto";
import { all, get, getMeta, run, setMeta } from "./db";
import { hashPassword, safeEqual, sha256, verifyPasswordHash } from "./security";

/*
 * Single-admin auth. Credentials come from ADMIN_USERNAME / ADMIN_PASSWORD in
 * the environment; once the password is changed from the admin, a scrypt hash
 * stored in the database takes over. Sessions are random tokens kept hashed in
 * the database and sent as an httpOnly cookie.
 */

const COOKIE = "vba_session";
const SESSION_DAYS = 7;

function cookieSecure(): boolean {
  if (process.env.COOKIE_SECURE === "false") return false;
  if (process.env.COOKIE_SECURE === "true") return true;
  return process.env.NODE_ENV === "production";
}

export function readCookie(req: Request, name: string): string | undefined {
  const raw = req.headers.cookie;
  if (!raw) return undefined;
  for (const part of raw.split(";")) {
    const i = part.indexOf("=");
    if (i < 0) continue;
    if (part.slice(0, i).trim() === name) return decodeURIComponent(part.slice(i + 1).trim());
  }
  return undefined;
}

export function adminUsername(): string {
  return (process.env.ADMIN_USERNAME || "admin").trim();
}

/** False until an admin password exists (env or database). */
export async function adminConfigured(): Promise<boolean> {
  return !!(await getMeta("admin_password_hash")) || !!process.env.ADMIN_PASSWORD;
}

export async function checkCredentials(username: string, password: string): Promise<boolean> {
  const userOk = safeEqual(username.trim().toLowerCase(), adminUsername().toLowerCase());
  const stored = await getMeta("admin_password_hash");
  let passOk = false;
  if (stored) passOk = verifyPasswordHash(password, stored);
  else if (process.env.ADMIN_PASSWORD) passOk = safeEqual(password, process.env.ADMIN_PASSWORD);
  return userOk && passOk;
}

export async function setAdminPassword(password: string) {
  await setMeta("admin_password_hash", hashPassword(password));
}

export async function createSession(res: Response, ip: string, userAgent: string) {
  const token = randomBytes(32).toString("base64url");
  const now = Date.now();
  const expires = now + SESSION_DAYS * 24 * 3600 * 1000;
  await run("DELETE FROM sessions WHERE expires_at < ?", now);
  await run(
    "INSERT INTO sessions (token_hash, created_at, expires_at, ip, user_agent) VALUES (?, ?, ?, ?, ?)",
    sha256(token),
    now,
    expires,
    ip,
    userAgent.slice(0, 300)
  );
  res.cookie(COOKIE, token, {
    httpOnly: true,
    secure: cookieSecure(),
    sameSite: "lax",
    path: "/",
    expires: new Date(expires),
  });
}

export async function destroySession(req: Request, res: Response) {
  const token = readCookie(req, COOKIE);
  if (token) await run("DELETE FROM sessions WHERE token_hash = ?", sha256(token));
  res.clearCookie(COOKIE, { path: "/" });
}

/** Ends every session except the current one (used after a password change). */
export async function revokeOtherSessions(req: Request) {
  const token = readCookie(req, COOKIE);
  await run("DELETE FROM sessions WHERE token_hash != ?", token ? sha256(token) : "");
}

/*
 * Sessions slide: each use (at most once an hour) pushes expiry back to 7 days,
 * so a device left idle for a week is signed out but one in daily use isn't.
 */
export async function isAdmin(req: Request): Promise<boolean> {
  const token = readCookie(req, COOKIE);
  if (!token || token.length > 100) return false;
  const hash = sha256(token);
  const row = await get<{ expires_at: number }>("SELECT expires_at FROM sessions WHERE token_hash = ?", hash);
  const now = Date.now();
  if (!row || row.expires_at <= now) return false;
  const fresh = now + SESSION_DAYS * 24 * 3600 * 1000;
  if (fresh - row.expires_at > 3600_000) await run("UPDATE sessions SET expires_at = ? WHERE token_hash = ?", fresh, hash);
  return true;
}

export interface SessionInfo {
  id: string;
  createdAt: number;
  expiresAt: number;
  ip: string;
  userAgent: string;
  current: boolean;
}

/** Signed-in devices (ids are a short prefix of the stored hash, never the token). */
export async function listSessions(req: Request): Promise<SessionInfo[]> {
  const token = readCookie(req, COOKIE);
  const mine = token ? sha256(token) : "";
  const rows = await all<{ token_hash: string; created_at: number; expires_at: number; ip: string; user_agent: string }>(
    "SELECT token_hash, created_at, expires_at, ip, user_agent FROM sessions WHERE expires_at > ? ORDER BY created_at DESC",
    Date.now()
  );
  return rows.map((r) => ({
    id: r.token_hash.slice(0, 16),
    createdAt: r.created_at,
    expiresAt: r.expires_at,
    ip: r.ip,
    userAgent: r.user_agent,
    current: r.token_hash === mine,
  }));
}

export async function revokeSession(req: Request, id: string): Promise<boolean> {
  if (!/^[a-f0-9]{16}$/.test(id)) return false;
  const token = readCookie(req, COOKIE);
  const mine = token ? sha256(token) : "";
  return (await run("DELETE FROM sessions WHERE substr(token_hash, 1, 16) = ? AND token_hash != ?", id, mine)).changes > 0;
}

/** Express middleware: every /api/admin route except sign-in passes through this. */
export async function requireAdmin(req: Request, res: Response, next: NextFunction) {
  try {
    if (!(await isAdmin(req))) {
      res.status(401).json({ error: "Not signed in" });
      return;
    }
    next();
  } catch (err) {
    next(err);
  }
}

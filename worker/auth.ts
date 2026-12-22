import { Hono } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { createMiddleware } from "hono/factory";
import { type AppEnv, readJson, type User } from "./context.ts";
import { ApiError } from "./errors.ts";

const SESSION_COOKIE = "session";
const SESSION_SECONDS = 30 * 24 * 60 * 60;
export const MAX_FAILURES = 5;
export const LOCK_MS = 10 * 60 * 1000;

const encoder = new TextEncoder();
const toHex = (buffer: ArrayBuffer | Uint8Array) =>
  [...new Uint8Array(buffer)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
const randomHex = (bytes: number) => toHex(crypto.getRandomValues(new Uint8Array(bytes)));
const sha256 = async (text: string) => toHex(await crypto.subtle.digest("SHA-256", encoder.encode(text)));

async function hashPin(pepper: string, salt: string, pin: string): Promise<string> {
  if (!pepper) throw new Error("PIN_PEPPER is not set");
  const key = await crypto.subtle.importKey("raw", encoder.encode(pepper), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return toHex(await crypto.subtle.sign("HMAC", key, encoder.encode(`${salt}:${pin}`)));
}

function sameString(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function readCredentials(body: Record<string, unknown>) {
  const nickname = typeof body.nickname === "string" ? body.nickname.normalize("NFC").trim() : "";
  const pin = typeof body.pin === "string" ? body.pin : "";
  if (!/^[가-힣ㄱ-ㅎㅏ-ㅣA-Za-z0-9_]{2,10}$/.test(nickname)) throw new ApiError("INVALID_NICKNAME");
  if (!/^\d{4,6}$/.test(pin)) throw new ApiError("INVALID_PIN");
  return { nickname, pin };
}

async function createSession(db: D1Database, userId: number, now: number) {
  const token = randomHex(32);
  await db.batch([
    db.prepare("DELETE FROM sessions WHERE user_id = ? AND expires_at <= ?").bind(userId, now),
    db.prepare("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)")
      .bind(await sha256(token), userId, now + SESSION_SECONDS * 1000),
  ]);
  return token;
}

const cookieOptions = { httpOnly: true, secure: true, sameSite: "Lax", path: "/" } as const;

export const requireUser = createMiddleware<AppEnv>(async (c, next) => {
  const token = getCookie(c, SESSION_COOKIE);
  const user = token
    ? await c.env.DB.prepare(
        "SELECT u.id, u.nickname FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ?",
      ).bind(await sha256(token), c.var.now).first<User>()
    : null;
  if (!user) throw new ApiError("UNAUTHORIZED");
  c.set("user", user);
  await next();
});

export const auth = new Hono<AppEnv>()
  .post("/register", async (c) => {
    const { nickname, pin } = readCredentials(await readJson(c));
    const salt = randomHex(16);
    const hash = await hashPin(c.env.PIN_PEPPER, salt, pin);
    const user = await c.env.DB.prepare(
      "INSERT INTO users (nickname, pin_hash, pin_salt, created_at) VALUES (?, ?, ?, ?) ON CONFLICT (nickname) DO NOTHING RETURNING id",
    ).bind(nickname, hash, salt, c.var.now).first<{ id: number }>();
    if (!user) throw new ApiError("NICKNAME_TAKEN");
    const token = await createSession(c.env.DB, user.id, c.var.now);
    setCookie(c, SESSION_COOKIE, token, { ...cookieOptions, maxAge: SESSION_SECONDS });
    return c.json({ nickname });
  })
  .post("/login", async (c) => {
    const { nickname, pin } = readCredentials(await readJson(c));
    const db = c.env.DB;
    const now = c.var.now;
    const user = await db.prepare("SELECT id, nickname, pin_hash, pin_salt FROM users WHERE nickname = ?")
      .bind(nickname)
      .first<{ id: number; nickname: string; pin_hash: string; pin_salt: string }>();
    if (!user) throw new ApiError("LOGIN_FAILED");

    // 확인하기 전에 시도 횟수를 먼저 올려, 동시에 여러 번 보내도 5번을 넘지 못하게 한다.
    const attempt = await db.prepare(
      "UPDATE users SET failed_count = failed_count + 1 WHERE id = ? AND (locked_until IS NULL OR locked_until <= ?) RETURNING failed_count",
    ).bind(user.id, now).first<{ failed_count: number }>();
    if (!attempt || attempt.failed_count > MAX_FAILURES) throw new ApiError("LOCKED");

    if (!sameString(await hashPin(c.env.PIN_PEPPER, user.pin_salt, pin), user.pin_hash)) {
      if (attempt.failed_count < MAX_FAILURES) throw new ApiError("LOGIN_FAILED");
      await db.prepare("UPDATE users SET failed_count = 0, locked_until = ? WHERE id = ?").bind(now + LOCK_MS, user.id).run();
      throw new ApiError("LOCKED");
    }

    await db.prepare("UPDATE users SET failed_count = 0, locked_until = NULL WHERE id = ?").bind(user.id).run();
    const token = await createSession(db, user.id, now);
    setCookie(c, SESSION_COOKIE, token, { ...cookieOptions, maxAge: SESSION_SECONDS });
    return c.json({ nickname: user.nickname });
  })
  .post("/logout", async (c) => {
    const token = getCookie(c, SESSION_COOKIE);
    if (token) await c.env.DB.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(await sha256(token)).run();
    deleteCookie(c, SESSION_COOKIE, cookieOptions);
    return c.json({ ok: true });
  });

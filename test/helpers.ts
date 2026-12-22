import { applyD1Migrations } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { decompose } from "../shared/jamo.ts";
import { createApp } from "../worker/app.ts";

export const DB = env.DB;
export const NOON = Date.parse("2026-12-22T03:00:00Z"); // 한국 시간 12:00
export const TODAY = "2026-12-22";

export const clock = { now: NOON };
const app = createApp(() => clock.now);

/** 테스트에서만 쓰는 단어 */
export const jamo = (word: string) => decompose(word)!;

export async function reset() {
  await applyD1Migrations(DB, env.TEST_MIGRATIONS);
  await DB.batch(
    ["guesses", "games", "sessions", "users", "words", "daily_puzzles"].map((table) => DB.prepare(`DELETE FROM ${table}`)),
  );
  clock.now = NOON;
}

export async function addWords(words: string[], isAnswer = true) {
  await DB.batch(
    words.map((word) =>
      DB.prepare("INSERT INTO words (jamo, word, length, is_answer) VALUES (?, ?, ?, ?)")
        .bind(jamo(word), word, jamo(word).length, isAnswer ? 1 : 0),
    ),
  );
}

export async function addPuzzle(mode: "daily" | "challenge", date: string, word: string, number = 1) {
  await DB.prepare("INSERT INTO daily_puzzles (mode, date, number, word, jamo, length) VALUES (?, ?, ?, ?, ?, ?)")
    .bind(mode, date, number, word, jamo(word), jamo(word).length)
    .run();
}

export class Client {
  cookie = "";

  async request(method: "GET" | "POST", path: string, body?: unknown) {
    const response = await app.request(
      `http://localhost/api${path}`,
      {
        method,
        headers: { cookie: this.cookie, ...(body === undefined ? {} : { "content-type": "application/json" }) },
        body: body === undefined ? undefined : JSON.stringify(body),
      },
      env,
    );
    const set = response.headers.get("set-cookie");
    if (set) this.cookie = set.split(";")[0]!;
    const text = await response.text();
    return { status: response.status, text, setCookie: set, data: JSON.parse(text) as any };
  }

  get = (path: string) => this.request("GET", path);
  post = (path: string, body: unknown = {}) => this.request("POST", path, body);
}

export async function newUser(nickname: string) {
  const client = new Client();
  const response = await client.post("/auth/register", { nickname, pin: "1234" });
  if (response.status !== 200) throw new Error(response.text);
  return client;
}

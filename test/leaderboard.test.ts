import { beforeEach, describe, expect, it } from "vitest";
import { Client, DB, newUser, NOON, reset, TODAY } from "./helpers.ts";

beforeEach(reset);

const userId = async (nickname: string) =>
  (await DB.prepare("SELECT id FROM users WHERE nickname = ?").bind(nickname).first<{ id: number }>())!.id;

async function addGame(nickname: string, mode: string, status: string, attempts = 1, elapsed = 1000, length = 5) {
  await DB.prepare(
    `INSERT INTO games (user_id, mode, puzzle_date, answer_word, answer_jamo, length, status, attempts, started_at, finished_at)
     VALUES (?, ?, ?, '사과', 'ㅅㅏㄱㅗㅏ', ?, ?, ?, ?, ?)`,
  ).bind(await userId(nickname), mode, mode === "endless" ? null : TODAY, length, status, attempts, NOON,
    status === "playing" ? null : NOON + elapsed).run();
}

const names = (rows: any[]) => rows.map((row) => `${row.rank}:${row.nickname}`);
const board = async (client: Client, query: string) => (await client.get(`/leaderboard?${query}`)).data;

describe("오늘의 단어 순위", () => {
  it("시도 횟수 순과 걸린 시간 순, 동점은 같은 순위", async () => {
    const me = await newUser("가가");
    for (const name of ["나나", "다다", "라라", "마마"]) await newUser(name);
    await addGame("가가", "daily", "won", 3, 5000);
    await addGame("나나", "daily", "won", 2, 9000);
    await addGame("다다", "daily", "won", 3, 4000);
    await addGame("라라", "daily", "won", 3, 5000);
    await addGame("마마", "daily", "lost", 5, 100);

    const byAttempts = await board(me, "mode=daily");
    expect(names(byAttempts.rows)).toEqual(["1:나나", "2:다다", "3:가가", "3:라라"]);
    expect(byAttempts.mine).toMatchObject({ rank: 3, attempts: 3, elapsedMs: 5000, me: true });

    const byTime = await board(me, "mode=daily&sort=time");
    expect(names(byTime.rows)).toEqual(["1:다다", "2:가가", "2:라라", "4:나나"]);
  });

  it("상위 50명 밖이어도 내 순위를 보여준다", async () => {
    const me = await newUser("꼴찌");
    for (let i = 0; i < 51; i++) {
      await DB.prepare("INSERT INTO users (nickname, pin_hash, pin_salt, created_at) VALUES (?, '', '', 0)").bind(`u${i}`).run();
      await addGame(`u${i}`, "daily", "won", 1, 100 + i);
    }
    await addGame("꼴찌", "daily", "won", 5, 99999);
    const result = await board(me, "mode=daily");
    expect(result.rows).toHaveLength(50);
    expect(result.mine).toMatchObject({ rank: 52, nickname: "꼴찌" });
  });
});

describe("매일의 단어 순위", () => {
  it("정답 횟수 순과 정답률 순, 정답률은 10판 이상만", async () => {
    const me = await newUser("가가");
    for (const name of ["나나", "다다"]) await newUser(name);
    const play = async (name: string, wins: number, losses: number) => {
      for (let i = 0; i < wins; i++) await addGame(name, "endless", "won");
      for (let i = 0; i < losses; i++) await addGame(name, "endless", "lost");
    };
    await play("가가", 12, 8); // 60%
    await play("나나", 9, 1); // 90%
    await play("다다", 1, 0); // 100%, 판 수 부족
    await addGame("나나", "endless", "playing");

    const byWins = await board(me, "mode=endless");
    expect(names(byWins.rows)).toEqual(["1:가가", "2:나나", "3:다다"]);
    expect(byWins.rows[1]).toMatchObject({ wins: 9, played: 10, rate: 0.9 });

    const byRate = await board(me, "mode=endless&sort=rate");
    expect(names(byRate.rows)).toEqual(["1:나나", "2:가가"]);
  });

  it("칸 수마다 따로 센다", async () => {
    const me = await newUser("가가");
    await newUser("나나");
    await addGame("가가", "endless", "won", 1, 1000, 5);
    for (let i = 0; i < 2; i++) await addGame("나나", "endless", "won", 1, 1000, 8);
    await addGame("가가", "endless", "lost", 8, 1000, 8);

    expect(names((await board(me, "mode=endless&length=5")).rows)).toEqual(["1:가가"]);
    const eight = await board(me, "mode=endless&length=8");
    expect(names(eight.rows)).toEqual(["1:나나", "2:가가"]);
    expect(eight.mine).toMatchObject({ wins: 0, played: 1 });
    expect((await board(me, "mode=endless&length=6")).rows).toEqual([]);
    expect((await me.get("/leaderboard?mode=endless&length=9")).status).toBe(400);
  });

  it("최단 시간, 최소 시도, 도전 횟수 순", async () => {
    const me = await newUser("가가");
    for (const name of ["나나", "다다"]) await newUser(name);
    await addGame("가가", "endless", "won", 4, 3000);
    await addGame("가가", "endless", "won", 2, 8000);
    await addGame("나나", "endless", "won", 3, 2000);
    await addGame("나나", "endless", "lost", 1, 10);
    for (let i = 0; i < 3; i++) await addGame("다다", "endless", "lost", 5, 10);

    const byTime = await board(me, "mode=endless&sort=time");
    expect(names(byTime.rows)).toEqual(["1:나나", "2:가가"]);
    expect(byTime.mine).toMatchObject({ elapsedMs: 3000, attempts: 2, wins: 2, played: 2 });
    expect(names((await board(me, "mode=endless&sort=attempts")).rows)).toEqual(["1:가가", "2:나나"]);

    const byPlayed = await board(me, "mode=endless&sort=played");
    expect(names(byPlayed.rows)).toEqual(["1:다다", "2:가가", "3:나나"]);
    expect(byPlayed.rows[0]).toMatchObject({ elapsedMs: null, attempts: null });
  });

  it("오늘 탭은 한국 시간 0시 이후에 끝낸 판만 센다", async () => {
    const me = await newUser("가가");
    await newUser("나나");
    const midnight = Date.parse("2026-12-22T00:00:00+09:00");
    // addGame은 NOON에 시작하므로 걸린 시간으로 끝낸 시각을 맞춘다.
    await addGame("가가", "endless", "won", 1, midnight - NOON);
    await addGame("나나", "endless", "won", 1, midnight - 1 - NOON);

    expect(names((await board(me, "mode=endless&period=today")).rows)).toEqual(["1:가가"]);
    expect((await board(me, "mode=endless&period=all")).rows).toHaveLength(2);
  });

  it("잘못된 조합은 거절한다", async () => {
    const me = await newUser("가가");
    for (const query of ["mode=daily&sort=wins", "mode=endless&sort=x", "mode=endless&period=week", "mode=x"]) {
      expect((await me.get(`/leaderboard?${query}`)).status).toBe(400);
    }
  });
});

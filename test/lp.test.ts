import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";
import type { Mode } from "../shared/constants.ts";
import { LP_TIME_LIMIT_MS, lpFor, rankOf } from "../shared/rank.ts";
import { addPuzzle, addWords, clock, DB, jamo, newUser, NOON, reset, TODAY } from "./helpers.ts";

beforeEach(reset);

describe("LP 계산", () => {
  it("적은 시도로, 빨리 맞힐수록 많다", () => {
    expect(lpFor("daily", 5, 1, 0)).toBe(140);
    expect(lpFor("daily", 5, 5, LP_TIME_LIMIT_MS)).toBe(70);
    expect(lpFor("daily", 5, 2, 60_000)).toBeGreaterThan(lpFor("daily", 5, 3, 60_000));
    expect(lpFor("daily", 5, 2, 60_000)).toBeGreaterThan(lpFor("daily", 5, 2, 120_000));
    expect(lpFor("daily", 5, 5, LP_TIME_LIMIT_MS * 3)).toBe(70);
  });

  it("같은 성적이면 챌린지 > 오늘의 단어 > 매일의 단어", () => {
    const at = (mode: Mode) => lpFor(mode, 6, 3, 90_000);
    expect(at("challenge")).toBeGreaterThan(at("daily"));
    expect(at("daily")).toBeGreaterThan(at("endless"));
    expect(lpFor("endless", 8, 1, 0)).toBeLessThan(lpFor("daily", 5, 5, LP_TIME_LIMIT_MS));
  });
});

describe("티어", () => {
  it("IV에서 I까지 올라간 뒤 다음 티어 IV가 된다", () => {
    expect([0, 100, 200, 300, 400].map((lp) => rankOf(lp).label))
      .toEqual(["아이언 IV", "아이언 III", "아이언 II", "아이언 I", "브론즈 IV"]);
    expect(rankOf(99)).toMatchObject({ label: "아이언 IV", into: 99, need: 100 });
    expect(rankOf(450)).toMatchObject({ label: "브론즈 IV", into: 50, need: 200 });
  });

  it("챌린저 I이 끝이다", () => {
    expect(rankOf(17099)).toMatchObject({ label: "챌린저 II", need: 900 });
    expect(rankOf(17100)).toMatchObject({ label: "챌린저 I", into: 0, need: null });
    expect(rankOf(20000)).toMatchObject({ label: "챌린저 I", into: 2900, need: null });
  });
});

describe("LP 지급", () => {
  it("맞히면 받고, 통계와 순위에 합계가 나온다", async () => {
    await addWords(["사과", "의자"]);
    await addPuzzle("daily", TODAY, "사과");
    const client = await newUser("유저");
    await client.post("/puzzle/daily/start");
    clock.now += 60_000;
    const miss = await client.post("/puzzle/daily/guess", { date: TODAY, jamo: jamo("의자") });
    expect(miss.data.lp).toBeNull();

    const gained = lpFor("daily", 5, 2, 60_000);
    const won = await client.post("/puzzle/daily/guess", { date: TODAY, jamo: jamo("사과") });
    expect(won.data.lp).toEqual({ gained, total: gained });
    expect((await client.get("/puzzle/daily")).data.game.lp).toEqual({ gained, total: gained });
    expect((await client.get("/me")).data.lp).toBe(gained);
    expect((await client.get("/leaderboard?mode=daily")).data.mine.lp).toBe(gained);
  });

  it("실패한 판은 LP가 없다", async () => {
    await addWords(["사과"]);
    const client = await newUser("유저");
    await client.post("/endless/start", { length: 5 });
    await client.post("/endless/start", { length: 5, forfeit: true });
    expect((await client.get("/me")).data.lp).toBe(0);
  });

  it("마이그레이션이 예전 판에 주는 LP가 계산식과 같다", async () => {
    await newUser("유저");
    const cases: [Mode, number, number, number][] = [
      ["daily", 5, 1, 0],
      ["challenge", 6, 4, 123_456],
      ["endless", 7, 3, 599_999],
      ["endless", 8, 8, 700_000],
    ];
    for (const [i, [mode, length, attempts, elapsed]] of cases.entries()) {
      await DB.prepare(
        `INSERT INTO games (user_id, mode, puzzle_date, answer_word, answer_jamo, length, status, attempts, started_at, finished_at)
         SELECT id, ?, ?, '', '', ?, 'won', ?, ?, ? FROM users`,
      ).bind(mode, mode === "endless" ? null : `2026-01-0${i + 1}`, length, attempts, NOON, NOON + elapsed).run();
    }
    const backfill = env.TEST_MIGRATIONS.find((m) => m.name.startsWith("0002"))!.queries.find((q) => q.includes("UPDATE games"))!;
    await DB.prepare(backfill).run();
    const { results } = await DB.prepare("SELECT lp FROM games ORDER BY id").all<{ lp: number }>();
    expect(results.map((row) => row.lp)).toEqual(cases.map((c) => lpFor(...c)));
  });
});

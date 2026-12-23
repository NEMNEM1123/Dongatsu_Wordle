import { beforeEach, describe, expect, it } from "vitest";
import { HISTORY_DAYS } from "../shared/constants.ts";
import { fillDays, heatLevel, weekday } from "../shared/history.ts";
import { addPuzzle, addWords, DB, jamo, newUser, NOON, reset, TODAY } from "./helpers.ts";

beforeEach(reset);

describe("통계의 날짜별 기록", () => {
  it("끝낸 시각의 한국 날짜로 묶는다", async () => {
    await addWords(["사과"]);
    await addPuzzle("daily", TODAY, "사과");
    const client = await newUser("유저");
    await client.post("/puzzle/daily/start");
    const won = await client.post("/puzzle/daily/guess", { date: TODAY, jamo: jamo("사과") });

    // 한국 시간 0시 직전과 직후에 끝낸 판, 그리고 범위 밖의 오래된 판
    const midnight = Date.parse("2026-12-21T15:00:00Z");
    const insert = (status: string, finishedAt: number) => DB.prepare(
      `INSERT INTO games (user_id, mode, answer_word, answer_jamo, length, status, attempts, started_at, finished_at)
       SELECT id, 'endless', '', '', 5, ?, 1, ?, ? FROM users`,
    ).bind(status, finishedAt, finishedAt).run();
    await insert("lost", midnight - 1);
    await insert("lost", midnight);
    await insert("won", NOON - HISTORY_DAYS * 24 * 60 * 60 * 1000);

    const me = (await client.get("/me")).data;
    expect(me.today).toBe(TODAY);
    expect(me.days).toEqual([
      { date: "2026-12-21", played: 1, wins: 0, lp: 0 },
      { date: TODAY, played: 2, wins: 1, lp: won.data.lp.gained },
    ]);
  });

  it("빈 날은 0으로 채우고 날짜순으로 놓는다", () => {
    const record = { date: "2026-12-21", played: 2, wins: 1, lp: 30 };
    expect(fillDays([record], TODAY, 3)).toEqual([
      { date: "2026-12-20", played: 0, wins: 0, lp: 0 },
      record,
      { date: TODAY, played: 0, wins: 0, lp: 0 },
    ]);
    expect(weekday("2026-12-20")).toBe(0);
  });

  it("많이 맞힌 날일수록 진하다", () => {
    expect([0, 1, 2, 3, 4, 5, 30].map(heatLevel)).toEqual([0, 1, 2, 3, 3, 4, 4]);
  });
});

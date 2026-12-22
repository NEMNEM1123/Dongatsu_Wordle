import { beforeEach, describe, expect, it } from "vitest";
import { addPuzzle, addWords, clock, DB, jamo, newUser, reset, TODAY } from "./helpers.ts";

const FIVE = ["사과", "의자", "하늘"];
const BY_LENGTH: Record<number, string> = { 5: "사과", 6: "신발", 7: "공책", 8: "도서관" };

beforeEach(reset);

const answerOf = async (id: number) =>
  (await DB.prepare("SELECT answer_word FROM games WHERE id = ?").bind(id).first<{ answer_word: string }>())!.answer_word;

describe("매일의 단어", () => {
  it.each([5, 6, 7, 8])("%i칸을 끝까지 한다", async (length) => {
    await addWords(Object.values(BY_LENGTH));
    const client = await newUser("유저");
    const started = await client.post("/endless/start", { length });
    expect(started.data.game).toMatchObject({ length, maxAttempts: length, answer: null });
    const word = BY_LENGTH[length]!;
    expect(started.text).not.toContain(word);
    const won = await client.post(`/endless/${started.data.game.id}/guess`, { jamo: jamo(word) });
    expect(won.data).toMatchObject({ status: "won", answer: word });
    expect((await client.get("/endless")).data).toEqual({ game: null, lastLength: length });
  });

  it("진행 중인 판은 하나뿐이고, 새로 시작하려면 포기해야 한다", async () => {
    await addWords(FIVE);
    const client = await newUser("유저");
    const first = (await client.post("/endless/start", { length: 5 })).data.game;
    expect((await client.get("/endless")).data.game.id).toBe(first.id);
    expect((await client.post("/endless/start", { length: 5 })).data.error.code).toBe("GAME_IN_PROGRESS");
    const second = (await client.post("/endless/start", { length: 5, forfeit: true })).data.game;
    expect(second.id).not.toBe(first.id);
    const stats = (await client.get("/me")).data.stats.endless;
    expect(stats).toMatchObject({ played: 1, wins: 0 });
    expect((await client.post(`/endless/${first.id}/guess`, { jamo: jamo("사과") })).data.error.code).toBe("GAME_OVER");
  });

  it("남의 판에는 추측할 수 없다", async () => {
    await addWords(FIVE);
    const owner = await newUser("주인");
    const other = await newUser("손님");
    const { id } = (await owner.post("/endless/start", { length: 5 })).data.game;
    expect((await other.post(`/endless/${id}/guess`, { jamo: jamo("사과") })).status).toBe(404);
  });

  it("최근에 푼 단어는 다시 내지 않고, 남는 단어가 없으면 제한을 푼다", async () => {
    await addWords(FIVE);
    const client = await newUser("유저");
    const seen: string[] = [];
    for (let i = 0; i < 4; i++) {
      clock.now += 1000;
      const { id } = (await client.post("/endless/start", { length: 5, forfeit: true })).data.game;
      seen.push(await answerOf(id));
    }
    expect(new Set(seen.slice(0, 3)).size).toBe(3);
    expect(FIVE).toContain(seen[3]);
  });

  it("30일 안에 출제될 단어는 내지 않는다", async () => {
    await addWords(FIVE);
    await addPuzzle("daily", TODAY, "사과");
    await addPuzzle("daily", "2027-01-21", "의자"); // 30일 뒤
    const client = await newUser("유저");
    for (let i = 0; i < 5; i++) {
      const { id } = (await client.post("/endless/start", { length: 5, forfeit: true })).data.game;
      expect(await answerOf(id)).toBe("하늘");
    }
  });

  it("낼 단어가 없거나 칸 수가 틀리면 거절한다", async () => {
    const client = await newUser("유저");
    expect((await client.post("/endless/start", { length: 5 })).data.error.code).toBe("NO_WORDS");
    for (const length of [4, 9, "5"]) {
      expect((await client.post("/endless/start", { length })).data.error.code).toBe("INVALID_REQUEST");
    }
  });
});

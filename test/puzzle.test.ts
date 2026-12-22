import { beforeEach, describe, expect, it } from "vitest";
import { addPuzzle, addWords, Client, clock, DB, jamo, newUser, reset, TODAY } from "./helpers.ts";

const ANSWER = "사과";
const OTHERS = ["의자", "하늘", "구름", "우산", "시계", "거울"];

beforeEach(async () => {
  await reset();
  await addWords([ANSWER, ...OTHERS, "신발"]);
  await addPuzzle("daily", TODAY, ANSWER, 7);
  await addPuzzle("challenge", TODAY, "신발", 7);
});

const guess = (client: Client, word: string, date = TODAY) =>
  client.post("/puzzle/daily/guess", { date, jamo: jamo(word) });

describe("오늘의 단어", () => {
  it("로그인해야 한다", async () => {
    expect((await new Client().get("/puzzle/daily")).status).toBe(401);
  });

  it("진행 중에는 어떤 응답에도 정답이 없다", async () => {
    const client = await newUser("유저");
    const responses = [
      await client.get("/puzzle/daily"),
      await client.post("/puzzle/daily/start"),
      await guess(client, "의자"),
      await client.get("/puzzle/daily"),
      await client.get("/me"),
      await client.get("/leaderboard?mode=daily"),
    ];
    for (const response of responses) {
      expect(response.text).not.toContain(ANSWER);
      expect(response.text).not.toContain(jamo(ANSWER));
    }
    expect(responses[2]!.data).toMatchObject({ attempts: 1, maxAttempts: 5, status: "playing", answer: null });
  });

  it("맞히면 정답과 걸린 시간을 보내고, 하루 한 판만 된다", async () => {
    const client = await newUser("유저");
    await client.post("/puzzle/daily/start");
    clock.now += 5000;
    await client.post("/puzzle/daily/start"); // 처음 시작 시각은 그대로
    clock.now += 5000;
    const won = await guess(client, ANSWER);
    expect(won.data).toMatchObject({ result: "GGGGG", status: "won", answer: ANSWER, elapsedMs: 10000 });
    expect((await guess(client, "의자")).data.error.code).toBe("GAME_OVER");
    expect((await client.post("/puzzle/daily/start")).data.game.status).toBe("won");
    expect((await DB.prepare("SELECT COUNT(*) AS n FROM games").first<{ n: number }>())!.n).toBe(1);
  });

  it("두 모드는 서로 독립이다", async () => {
    const client = await newUser("유저");
    await client.post("/puzzle/daily/start");
    const challenge = await client.post("/puzzle/challenge/start");
    expect(challenge.data).toMatchObject({ length: 6, maxAttempts: 6, number: 7 });
    expect((await client.get("/puzzle/daily")).data).toMatchObject({ length: 5, maxAttempts: 5 });
  });

  it("칸 수만큼 틀리면 실패", async () => {
    const client = await newUser("유저");
    await client.post("/puzzle/daily/start");
    for (const word of OTHERS.slice(0, 4)) expect((await guess(client, word)).data.status).toBe("playing");
    expect((await guess(client, OTHERS[4]!)).data).toMatchObject({ status: "lost", answer: ANSWER });
  });

  it("거절된 입력은 기회를 줄이지 않는다", async () => {
    const client = await newUser("유저");
    expect((await guess(client, "의자")).data.error.code).toBe("NOT_STARTED");
    await client.post("/puzzle/daily/start");
    await guess(client, "의자");
    const send = async (value: unknown) => (await client.post("/puzzle/daily/guess", { date: TODAY, jamo: value })).data.error.code;
    expect(await send("ㅅㅏ")).toBe("INCOMPLETE");
    expect(await send("ㅏㅏㅏㅏㅏ")).toBe("NOT_IN_DICTIONARY");
    expect(await send(jamo("의자"))).toBe("DUPLICATE_GUESS");
    expect(await send("abcde")).toBe("INVALID_REQUEST");
    expect(await send(12345)).toBe("INVALID_REQUEST");
    expect((await client.get("/puzzle/daily")).data.game.attempts).toBe(1);
  });

  it.each([
    ["같은 단어", "의자", "의자"],
    ["다른 단어", "의자", "하늘"],
  ])("동시에 %s를 두 번 내도 기회는 한 번만 준다", async (_, first, second) => {
    const client = await newUser("유저");
    await client.post("/puzzle/daily/start");
    const responses = await Promise.all([guess(client, first), guess(client, second)]);
    expect(responses.filter((r) => r.status === 200)).toHaveLength(1);
    expect((await client.get("/puzzle/daily")).data.game).toMatchObject({ attempts: 1, guesses: [expect.anything()] });
  });

  it("한국 시간 자정이 지나면 어제 날짜 제출을 거절하고 새 문제를 준다", async () => {
    await addPuzzle("daily", "2026-12-23", "의자", 8);
    const client = await newUser("유저");
    await client.post("/puzzle/daily/start");
    clock.now = Date.parse("2026-12-22T15:00:00Z");
    expect((await guess(client, ANSWER)).data.error.code).toBe("PUZZLE_CHANGED");
    expect((await client.get("/puzzle/daily")).data).toMatchObject({ date: "2026-12-23", number: 8, game: null });
  });

  it("일정이 없으면 알려준다", async () => {
    const client = await newUser("유저");
    clock.now += 24 * 60 * 60 * 1000;
    expect((await client.get("/puzzle/daily")).data.error.code).toBe("NO_PUZZLE");
  });
});

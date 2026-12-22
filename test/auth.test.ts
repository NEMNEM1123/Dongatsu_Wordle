import { beforeEach, describe, expect, it } from "vitest";
import { Client, clock, DB, newUser, reset } from "./helpers.ts";

beforeEach(reset);

describe("계정", () => {
  it("가입하면 세션 쿠키를 주고, PIN과 토큰은 원문으로 저장하지 않는다", async () => {
    const client = new Client();
    const response = await client.post("/auth/register", { nickname: "돈가스", pin: "4821" });
    expect(response.status).toBe(200);
    for (const attribute of ["HttpOnly", "Secure", "SameSite=Lax", "Max-Age=2592000"]) {
      expect(response.setCookie).toContain(attribute);
    }
    const user = await DB.prepare("SELECT * FROM users").first();
    expect(Object.values(user!)).not.toContain("4821");
    const session = await DB.prepare("SELECT token_hash FROM sessions").first<{ token_hash: string }>();
    expect(client.cookie).not.toContain(session!.token_hash);
    expect((await client.get("/me")).data.nickname).toBe("돈가스");
  });

  it("중복 닉네임과 잘못된 형식을 거절한다", async () => {
    await newUser("abc");
    const client = new Client();
    expect((await client.post("/auth/register", { nickname: "ABC", pin: "1234" })).data.error.code).toBe("NICKNAME_TAKEN");
    for (const nickname of ["a", "열한글자가넘는닉네임이다", "a b", "<b>"]) {
      expect((await client.post("/auth/register", { nickname, pin: "1234" })).data.error.code).toBe("INVALID_NICKNAME");
    }
    for (const pin of ["123", "1234567", "12a4"]) {
      expect((await client.post("/auth/register", { nickname: "새사람", pin })).data.error.code).toBe("INVALID_PIN");
    }
  });

  it("로그인과 로그아웃, 30일 만료", async () => {
    await newUser("유저");
    const client = new Client();
    expect((await client.post("/auth/login", { nickname: "유저", pin: "1234" })).status).toBe(200);
    const cookie = client.cookie;
    clock.now += 30 * 24 * 60 * 60 * 1000;
    expect((await client.get("/me")).status).toBe(401);
    clock.now -= 1000;
    expect((await client.get("/me")).status).toBe(200);
    await client.post("/auth/logout");
    client.cookie = cookie;
    expect((await client.get("/me")).status).toBe(401);
  });

  it("5번 틀리면 10분 잠근다", async () => {
    await newUser("유저");
    const client = new Client();
    const login = (pin: string) => client.post("/auth/login", { nickname: "유저", pin });
    for (let i = 0; i < 4; i++) expect((await login("0000")).data.error.code).toBe("LOGIN_FAILED");
    expect((await login("0000")).data.error.code).toBe("LOCKED");
    expect((await login("1234")).data.error.code).toBe("LOCKED");
    clock.now += 10 * 60 * 1000;
    expect((await login("1234")).status).toBe(200);
  });

  it("동시에 많이 보내도 5번까지만 확인한다", async () => {
    await newUser("유저");
    const responses = await Promise.all(
      Array.from({ length: 12 }, () => new Client().post("/auth/login", { nickname: "유저", pin: "0000" })),
    );
    expect(responses.filter((r) => r.data.error.code === "LOGIN_FAILED").length).toBeLessThanOrEqual(4);
  });
});

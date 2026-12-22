import { Hono } from "hono";
import { auth } from "./auth.ts";
import type { AppEnv } from "./context.ts";
import { endless } from "./endless.ts";
import { ApiError } from "./errors.ts";
import { puzzle } from "./puzzle.ts";
import { records } from "./records.ts";

/** 시각은 서버 시계에서만 읽는다. 테스트에서는 `clock`을 바꿔 넣는다. */
export function createApp(clock: () => number = Date.now) {
  const app = new Hono<AppEnv>().basePath("/api");

  app.use(async (c, next) => {
    c.set("now", clock());
    await next();
    c.header("Cache-Control", "no-store");
  });

  app.get("/health", (c) => c.json({ ok: true }));
  app.route("/auth", auth);
  app.route("/puzzle", puzzle);
  app.route("/endless", endless);
  app.route("/", records);

  const fail = (error: ApiError) => Response.json(
    { error: { code: error.code, message: error.message } },
    { status: error.status, headers: { "Cache-Control": "no-store" } },
  );
  app.notFound(() => fail(new ApiError("NOT_FOUND")));
  app.onError((error) => {
    if (error instanceof ApiError) return fail(error);
    console.error(error.message);
    return fail(new ApiError("SERVER_ERROR"));
  });

  return app;
}

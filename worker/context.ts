import type { Context } from "hono";
import { ApiError } from "./errors.ts";

export interface Bindings {
  DB: D1Database;
  PIN_PEPPER: string;
}

export interface User {
  id: number;
  nickname: string;
}

export type AppEnv = { Bindings: Bindings; Variables: { user: User; now: number } };

export async function readJson(c: Context<AppEnv>): Promise<Record<string, unknown>> {
  if (!c.req.header("content-type")?.includes("application/json")) throw new ApiError("INVALID_REQUEST");
  const body: unknown = await c.req.json().catch(() => null);
  if (typeof body !== "object" || body === null || Array.isArray(body)) throw new ApiError("INVALID_REQUEST");
  return body as Record<string, unknown>;
}

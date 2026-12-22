import { Hono } from "hono";
import type { LeaderboardResponse, LeaderboardRow, LeaderboardSort, MeResponse, ModeStats } from "../shared/api.ts";
import { LEADERBOARD_SIZE, LENGTHS, MIN_GAMES_FOR_RATE, type Mode } from "../shared/constants.ts";
import { kstDate } from "../shared/date.ts";
import { requireUser } from "./auth.ts";
import type { AppEnv } from "./context.ts";
import { ApiError } from "./errors.ts";

const emptyStats = (): ModeStats => ({ played: 0, wins: 0, rate: 0, distribution: {} });

async function myStats(db: D1Database, userId: number): Promise<MeResponse["stats"]> {
  const { results } = await db.prepare(
    `SELECT mode, status, attempts, COUNT(*) AS count FROM games
     WHERE user_id = ? AND status != 'playing' GROUP BY mode, status, attempts`,
  ).bind(userId).all<{ mode: Mode; status: string; attempts: number; count: number }>();

  const stats: MeResponse["stats"] = { daily: emptyStats(), challenge: emptyStats(), endless: emptyStats() };
  for (const row of results) {
    const mode = stats[row.mode];
    mode.played += row.count;
    if (row.status === "won") {
      mode.wins += row.count;
      mode.distribution[row.attempts] = (mode.distribution[row.attempts] ?? 0) + row.count;
    }
  }
  for (const mode of Object.values(stats)) mode.rate = mode.played ? mode.wins / mode.played : 0;
  return stats;
}

// 정렬 기준은 아래 고정 문자열에서만 고른다.
const PUZZLE_ORDER = { attempts: "attempts, elapsedMs", time: "elapsedMs, attempts" } as const;
const ENDLESS_ORDER = { wins: "wins DESC, rate DESC", rate: "rate DESC, wins DESC" } as const;

type RankedRow = Omit<LeaderboardRow, "me"> & { userId: number };

async function ranked(db: D1Database, sql: string, values: (string | number)[], userId: number) {
  // 상위 N명과 내 순위를 한 번에 가져온다.
  const { results } = await db.prepare(
    `WITH ranked AS (${sql})
     SELECT * FROM ranked WHERE position <= ${LEADERBOARD_SIZE} OR userId = ? ORDER BY position`,
  ).bind(...values, userId).all<RankedRow & { position: number }>();

  let mine: LeaderboardRow | null = null;
  const rows: LeaderboardRow[] = [];
  for (const { userId: id, position, ...rest } of results) {
    const row: LeaderboardRow = { ...rest, me: id === userId };
    if (row.me) mine = row;
    if (position <= LEADERBOARD_SIZE) rows.push(row);
  }
  return { rows, mine };
}

function puzzleBoard(db: D1Database, mode: string, sort: keyof typeof PUZZLE_ORDER, date: string, userId: number) {
  const order = PUZZLE_ORDER[sort];
  return ranked(
    db,
    `SELECT *, RANK() OVER (ORDER BY ${order}) AS rank, ROW_NUMBER() OVER (ORDER BY ${order}, userId) AS position
     FROM (SELECT g.user_id AS userId, u.nickname, g.attempts, g.finished_at - g.started_at AS elapsedMs
           FROM games g JOIN users u ON u.id = g.user_id
           WHERE g.mode = ? AND g.puzzle_date = ? AND g.status = 'won')`,
    [mode, date],
    userId,
  );
}

function endlessBoard(db: D1Database, sort: keyof typeof ENDLESS_ORDER, length: number, userId: number) {
  const order = ENDLESS_ORDER[sort];
  const minimum = sort === "rate" ? MIN_GAMES_FOR_RATE : 1;
  return ranked(
    db,
    `SELECT *, RANK() OVER (ORDER BY ${order}) AS rank, ROW_NUMBER() OVER (ORDER BY ${order}, userId) AS position
     FROM (SELECT g.user_id AS userId, u.nickname, COUNT(*) AS played,
                  SUM(g.status = 'won') AS wins, SUM(g.status = 'won') * 1.0 / COUNT(*) AS rate
           FROM games g JOIN users u ON u.id = g.user_id
           WHERE g.mode = 'endless' AND g.status != 'playing' AND g.length = ?
           GROUP BY g.user_id HAVING COUNT(*) >= ?)`,
    [length, minimum],
    userId,
  );
}

export const records = new Hono<AppEnv>()
  .get("/me", requireUser, async (c) =>
    c.json({ nickname: c.var.user.nickname, stats: await myStats(c.env.DB, c.var.user.id) } satisfies MeResponse),
  )
  .get("/leaderboard", requireUser, async (c) => {
    const mode = c.req.query("mode") ?? "daily";
    const sort = c.req.query("sort") ?? (mode === "endless" ? "wins" : "attempts");
    const db = c.env.DB;
    const userId = c.var.user.id;

    // 매일의 단어는 칸 수마다 따로 겨룬다.
    const length = Number(c.req.query("length") ?? LENGTHS[0]);
    if (mode === "endless" && !(LENGTHS as readonly number[]).includes(length)) throw new ApiError("INVALID_REQUEST");

    let board: { rows: LeaderboardRow[]; mine: LeaderboardRow | null };
    if ((mode === "daily" || mode === "challenge") && (sort === "attempts" || sort === "time")) {
      board = await puzzleBoard(db, mode, sort, kstDate(c.var.now), userId);
    } else if (mode === "endless" && (sort === "wins" || sort === "rate")) {
      board = await endlessBoard(db, sort, length, userId);
    } else {
      throw new ApiError("INVALID_REQUEST");
    }
    return c.json({ mode: mode as Mode, sort: sort as LeaderboardSort, ...board } satisfies LeaderboardResponse);
  });

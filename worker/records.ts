import { Hono } from "hono";
import type {
  DayRecord,
  LeaderboardPeriod,
  LeaderboardResponse,
  LeaderboardRow,
  LeaderboardSort,
  MeResponse,
  ModeStats,
} from "../shared/api.ts";
import { HISTORY_DAYS, LEADERBOARD_SIZE, LENGTHS, MIN_GAMES_FOR_RATE, type Mode } from "../shared/constants.ts";
import { kstDate, kstMidnight } from "../shared/date.ts";
import { requireUser } from "./auth.ts";
import type { AppEnv } from "./context.ts";
import { ApiError } from "./errors.ts";
import { totalLp } from "./game.ts";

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

/** 날짜는 판을 끝낸 시각의 한국 날짜로 나눈다. */
async function myDays(db: D1Database, userId: number, now: number): Promise<DayRecord[]> {
  const since = kstMidnight(now) - (HISTORY_DAYS - 1) * 24 * 60 * 60 * 1000;
  const { results } = await db.prepare(
    `SELECT date(finished_at / 1000, 'unixepoch', '+9 hours') AS date,
            COUNT(*) AS played, SUM(status = 'won') AS wins, SUM(lp) AS lp
     FROM games WHERE user_id = ? AND status != 'playing' AND finished_at >= ?
     GROUP BY 1 ORDER BY 1`,
  ).bind(userId, since).all<DayRecord>();
  return results;
}

// 정렬 기준은 아래 고정 문자열에서만 고른다.
const PUZZLE_ORDER = { attempts: "attempts, elapsedMs", time: "elapsedMs, attempts" } as const;
const ENDLESS_ORDER = {
  wins: "wins DESC, rate DESC",
  rate: "rate DESC, wins DESC",
  played: "played DESC, wins DESC",
  time: "elapsedMs, attempts",
  attempts: "attempts, elapsedMs",
} as const;

type RankedRow = Omit<LeaderboardRow, "me"> & { userId: number };

async function ranked(db: D1Database, sql: string, values: (string | number)[], userId: number) {
  // 상위 N명과 내 순위를 한 번에 가져온다.
  const { results } = await db.prepare(
    `WITH ranked AS (${sql})
     SELECT *, (SELECT COALESCE(SUM(lp), 0) FROM games WHERE games.user_id = ranked.userId) AS lp
     FROM ranked WHERE position <= ${LEADERBOARD_SIZE} OR userId = ? ORDER BY position`,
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

function endlessBoard(
  db: D1Database,
  sort: keyof typeof ENDLESS_ORDER,
  length: number,
  period: LeaderboardPeriod,
  now: number,
  userId: number,
) {
  const order = ENDLESS_ORDER[sort];
  const minGames = sort === "rate" ? MIN_GAMES_FOR_RATE : 1;
  // 최단 시간과 최소 시도는 맞힌 판이 있어야 겨룰 수 있다.
  const minWins = sort === "time" || sort === "attempts" ? 1 : 0;
  // 끝낸 시각이 이 값 이상인 판만 센다.
  const since = period === "today" ? kstMidnight(now) : 0;
  return ranked(
    db,
    `SELECT *, RANK() OVER (ORDER BY ${order}) AS rank, ROW_NUMBER() OVER (ORDER BY ${order}, userId) AS position
     FROM (SELECT g.user_id AS userId, u.nickname, COUNT(*) AS played,
                  SUM(g.status = 'won') AS wins, SUM(g.status = 'won') * 1.0 / COUNT(*) AS rate,
                  MIN(CASE WHEN g.status = 'won' THEN g.attempts END) AS attempts,
                  MIN(CASE WHEN g.status = 'won' THEN g.finished_at - g.started_at END) AS elapsedMs
           FROM games g JOIN users u ON u.id = g.user_id
           WHERE g.mode = 'endless' AND g.status != 'playing' AND g.length = ? AND g.finished_at >= ?
           GROUP BY g.user_id HAVING COUNT(*) >= ? AND SUM(g.status = 'won') >= ?)`,
    [length, since, minGames, minWins],
    userId,
  );
}

export const records = new Hono<AppEnv>()
  .get("/me", requireUser, async (c) =>
    c.json({
      nickname: c.var.user.nickname,
      lp: await totalLp(c.env.DB, c.var.user.id),
      stats: await myStats(c.env.DB, c.var.user.id),
      today: kstDate(c.var.now),
      days: await myDays(c.env.DB, c.var.user.id, c.var.now),
    } satisfies MeResponse),
  )
  .get("/leaderboard", requireUser, async (c) => {
    const mode = c.req.query("mode") ?? "daily";
    const sort = c.req.query("sort") ?? (mode === "endless" ? "wins" : "attempts");
    const db = c.env.DB;
    const userId = c.var.user.id;

    // 매일의 단어는 칸 수마다 따로 겨룬다.
    const length = Number(c.req.query("length") ?? LENGTHS[0]);
    if (mode === "endless" && !(LENGTHS as readonly number[]).includes(length)) throw new ApiError("INVALID_REQUEST");

    const period = c.req.query("period") ?? "all";
    if (mode === "endless" && period !== "all" && period !== "today") throw new ApiError("INVALID_REQUEST");

    let board: { rows: LeaderboardRow[]; mine: LeaderboardRow | null };
    if ((mode === "daily" || mode === "challenge") && (sort === "attempts" || sort === "time")) {
      board = await puzzleBoard(db, mode, sort, kstDate(c.var.now), userId);
    } else if (mode === "endless" && Object.hasOwn(ENDLESS_ORDER, sort)) {
      board = await endlessBoard(db, sort as keyof typeof ENDLESS_ORDER, length, period as LeaderboardPeriod, c.var.now, userId);
    } else {
      throw new ApiError("INVALID_REQUEST");
    }
    return c.json({ mode: mode as Mode, sort: sort as LeaderboardSort, ...board } satisfies LeaderboardResponse);
  });

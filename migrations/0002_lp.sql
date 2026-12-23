ALTER TABLE games ADD COLUMN lp INTEGER NOT NULL DEFAULT 0;

-- 이미 맞힌 판에도 shared/rank.ts의 lpFor와 같은 식으로 LP를 준다.
UPDATE games SET lp =
  CASE mode WHEN 'challenge' THEN 100 WHEN 'daily' THEN 70 ELSE 30 END
  + CAST(ROUND(CASE mode WHEN 'challenge' THEN 50 WHEN 'daily' THEN 35 ELSE 15 END
      * (length - attempts) * 1.0 / (length - 1)) AS INTEGER)
  + CAST(ROUND(CASE mode WHEN 'challenge' THEN 50 WHEN 'daily' THEN 35 ELSE 15 END
      * MAX(0, 600000 - (finished_at - started_at)) / 600000.0) AS INTEGER)
WHERE status = 'won';

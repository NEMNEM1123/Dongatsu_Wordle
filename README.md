# 오늘의 돈가스

한글 단어를 자모로 풀어 맞히는 게임. 요구사항은 `WORDLE_PLAN.md`.

## 로컬 실행

```powershell
npm install
# .dev.vars 파일에 PIN_PEPPER=<긴 임의 문자열> 을 적는다.
npm run db:migrate
npm run seed:local   # data/dev-words.txt 필요 (커밋하지 않는 파일)
npm run dev
```

검사: `npm run typecheck`, `npm test`, `npm run build`

## 실제 단어 넣기 (8단계)

단어 자료: 국립국어원 한국어기초사전 (CC BY-SA 2.0 KR, 게임 방법 화면에 출처 표시).

1. 한국어기초사전 전체 내려받기(JSON)를 풀어 `data/raw/krdict/` 에 둔다.
2. `npm run words:build` — `data/words.txt`(입력 가능)와 `data/answers.txt`(정답)를 만든다.
3. 뺄 정답은 `data/answers-exclude.txt`에 적고 2를 다시 실행한다.
4. 로컬 확인: `node scripts/build-schedule.ts --local`
5. 운영 반영: `npm run words:upload`

`data/` 는 커밋하지 않으므로 따로 보관한다.

## 배포 (10단계)

```powershell
npx wrangler login
npx wrangler d1 create dongatsu-wordle     # database_id를 wrangler.jsonc에 넣는다
npx wrangler d1 migrations apply dongatsu-wordle --remote
npm run words:upload
npx wrangler secret put PIN_PEPPER
```

Cloudflare 자동 배포: Production branch `main`, Build command `npm run build`, Deploy command `npx wrangler deploy`, Root directory 비움.

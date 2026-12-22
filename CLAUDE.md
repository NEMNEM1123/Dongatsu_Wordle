# 오늘의 돈가스

전체 요구사항은 `WORDLE_PLAN.md`를 따른다.

## 작업 규칙
- 커밋은 사용자가 요청할 때만 한다. 푸시와 `git config` 변경은 하지 않는다.
- 다음 작업으로 넘어가기 전에 `npm run typecheck`, `npm test`, `npm run build`가 모두 통과해야 한다.
- 계획서에 없는 기능은 먼저 제안한다.
- 정답, 비밀 키, PIN을 코드, 로그, 커밋에 남기지 않는다. 단어 목록은 `data/`(gitignore)와 D1에만 둔다.
- 화면 문구는 모두 한국어.

## 명령
- `npm run db:migrate` 로컬 D1 마이그레이션
- `npm run seed:local` 개발용 단어(`data/dev-words.txt`)와 5일치 일정 넣기
- `npm run dev` 화면과 API 함께 실행
- 로컬 비밀 키는 `.dev.vars`의 `PIN_PEPPER`

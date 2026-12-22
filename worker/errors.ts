import type { ContentfulStatusCode } from "hono/utils/http-status";

const ERRORS = {
  INVALID_REQUEST: [400, "잘못된 요청이에요"],
  INVALID_NICKNAME: [400, "닉네임은 2~10자의 한글, 영문, 숫자, _ 로 정해 주세요"],
  INVALID_PIN: [400, "PIN은 숫자 4~6자리예요"],
  NICKNAME_TAKEN: [409, "이미 쓰는 닉네임이에요"],
  LOGIN_FAILED: [401, "닉네임이나 PIN이 맞지 않아요"],
  LOCKED: [429, "여러 번 틀려서 잠겼어요. 10분 뒤에 다시 해 주세요"],
  UNAUTHORIZED: [401, "로그인이 필요해요"],
  NOT_FOUND: [404, "찾을 수 없어요"],
  NO_PUZZLE: [404, "오늘의 문제가 아직 준비되지 않았어요"],
  NO_WORDS: [503, "낼 수 있는 단어가 없어요"],
  NOT_STARTED: [409, "먼저 시작해 주세요"],
  GAME_OVER: [409, "이미 끝난 판이에요"],
  GAME_IN_PROGRESS: [409, "진행 중인 판이 있어요"],
  PUZZLE_CHANGED: [409, "날짜가 바뀌어 새 문제가 나왔어요"],
  INCOMPLETE: [400, "칸을 모두 채워 주세요"],
  NOT_IN_DICTIONARY: [400, "사전에 없는 단어예요"],
  DUPLICATE_GUESS: [400, "이미 입력한 단어예요"],
  CONFLICT: [409, "동시에 제출됐어요. 다시 확인해 주세요"],
  SERVER_ERROR: [500, "문제가 생겼어요. 잠시 뒤에 다시 해 주세요"],
} as const satisfies Record<string, readonly [ContentfulStatusCode, string]>;

export type ErrorCode = keyof typeof ERRORS;

export class ApiError extends Error {
  readonly code: ErrorCode;
  constructor(code: ErrorCode) {
    super(ERRORS[code][1]);
    this.code = code;
  }
  get status(): ContentfulStatusCode {
    return ERRORS[this.code][0];
  }
}

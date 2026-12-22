export class RequestError extends Error {
  readonly code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
  }
}

export async function api<T>(path: string, body?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, body === undefined ? undefined : {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    throw new RequestError("NETWORK", "연결할 수 없어요. 인터넷을 확인해 주세요");
  }
  const data = await response.json().catch(() => null) as { error?: { code: string; message: string } } | null;
  if (!response.ok || !data) {
    throw new RequestError(data?.error?.code ?? "SERVER_ERROR", data?.error?.message ?? "문제가 생겼어요. 잠시 뒤에 다시 해 주세요");
  }
  return data as T;
}

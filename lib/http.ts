import "server-only";
import type { z } from "zod";
import type { ApiError, ErrorCode } from "./types";

const MAX_BODY = 4096;

const STATUS: Record<ErrorCode, number> = {
  BAD_INPUT: 400, RATE_LIMITED: 429, INDEX_ERROR: 500,
  SEARCH_DOWN: 503, TRANSLATION_DOWN: 503, QUIZ_DOWN: 503, FEEDBACK_DOWN: 503,
};

export function fail(code: ErrorCode, message: string, retryAfter?: number): Response {
  const body: ApiError = { error: { code, message, ...(retryAfter ? { retryAfter } : {}) } };
  return Response.json(body, {
    status: STATUS[code],
    headers: { "cache-control": "no-store", ...(retryAfter ? { "retry-after": String(retryAfter) } : {}) },
  });
}

async function readLimited(request: Request): Promise<string | null> {
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY) return null;
  const reader = request.body?.getReader();
  if (!reader) return "";
  const parts: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return Buffer.concat(parts).toString("utf8");
    size += value.byteLength;
    if (size > MAX_BODY) {
      await reader.cancel();
      return null;
    }
    parts.push(value);
  }
}

export async function readBody<S extends z.ZodType>(
  request: Request, schema: S,
): Promise<{ data: z.output<S> } | { response: Response }> {
  const text = await readLimited(request);
  if (text === null) return { response: fail("BAD_INPUT", "That request is too large.") };
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { response: fail("BAD_INPUT", "The request is not valid JSON.") };
  }
  const parsed = schema.safeParse(json);
  if (parsed.success) return { data: parsed.data };
  const issue = parsed.error.issues[0];
  const own = issue.path[0] === "question" && (issue.code === "too_small" || issue.code === "too_big");
  return { response: fail("BAD_INPUT", own ? issue.message : "Something in that request isn't valid.") };
}

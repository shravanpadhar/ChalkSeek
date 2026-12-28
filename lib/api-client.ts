import type { AnswerEvent, ApiError, Language, Mode, MomentsEvent } from "./types";

export type AskRequest = { question: string; lecture: string | null; language: Language; mode: Mode };
export type AskFailure = { code: string; message: string };

export function failure(error: unknown): AskFailure {
  if (error && typeof error === "object" && "code" in error && "message" in error && typeof error.code === "string") {
    return error as AskFailure;
  }
  return typeof navigator !== "undefined" && !navigator.onLine
    ? { code: "OFFLINE", message: "You're offline. Your question is still here." }
    : { code: "NETWORK", message: "We couldn't reach ChalkSeek. Your question is still here, so try again." };
}

/** Sends JSON and throws `{ code, message }` for every error the API reports. */
export async function post(path: string, body: unknown, signal?: AbortSignal): Promise<Response> {
  const response = await fetch(path, {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal,
  });
  if (response.ok) return response;
  const json = (await response.json().catch(() => null)) as ApiError | null;
  throw json?.error ?? { code: "SERVER", message: "Something went wrong on our side. Try again in a minute." };
}

/** Splits an event stream into events. Handles events cut in two by the network. */
export async function readEvents(stream: ReadableStream<Uint8Array>, onEvent: (name: string, data: unknown) => void) {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return;
    buffer += decoder.decode(value, { stream: true });
    const blocks = buffer.split("\n\n");
    buffer = blocks.pop()!;
    for (const block of blocks) {
      const name = /^event: (.*)$/m.exec(block)?.[1];
      const data = /^data: (.*)$/m.exec(block)?.[1];
      if (name && data) onEvent(name, JSON.parse(data));
    }
  }
}

export async function ask(
  request: AskRequest,
  on: { moments: (e: MomentsEvent) => void; answer: (e: AnswerEvent) => void; done: (totalMs: number) => void },
  signal: AbortSignal,
) {
  const response = await post("/api/ask", request, signal);
  await readEvents(response.body!, (name, data) => {
    if (name === "moments") on.moments(data as MomentsEvent);
    if (name === "answer") on.answer(data as AnswerEvent);
    if (name === "done") on.done((data as { totalMs: number }).totalMs);
  });
}

const HANDOFF = "chalkseek:ask";

/**
 * Pressing Ask on the home page should run the question on /ask, but opening a shared link must not.
 * The URL looks the same in both cases, so the difference travels through session storage.
 */
export function handOff(request: AskRequest) {
  try {
    sessionStorage.setItem(HANDOFF, JSON.stringify(request));
  } catch { /* storage blocked: /ask still opens with the question filled in */ }
}

export function takeHandOff(question: string): AskRequest | null {
  try {
    const request = JSON.parse(sessionStorage.getItem(HANDOFF) ?? "null") as AskRequest | null;
    sessionStorage.removeItem(HANDOFF);
    return request?.question === question ? request : null;
  } catch {
    return null;
  }
}

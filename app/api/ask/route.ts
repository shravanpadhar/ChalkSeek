import { answerModels, translate, translateModels, writeAnswer } from "@/lib/ai/answer";
import { embed, rerank } from "@/lib/ai/cloudflare";
import { cacheKey, readCache, writeCache } from "@/lib/cache";
import { savedFor } from "@/lib/demo";
import { env } from "@/lib/env";
import { fail, readBody } from "@/lib/http";
import { getIndex, type IndexStore } from "@/lib/index-store";
import { countVisitor, takeAnswer, visitorId } from "@/lib/limits";
import { search, SearchDown, type SearchResult } from "@/lib/retrieval/search";
import { askSchema } from "@/lib/schemas";
import type { AnswerEvent, MomentsEvent } from "@/lib/types";

export const maxDuration = 60;
const TIME_LIMIT_MS = 45_000;

type Send = (event: "moments" | "answer" | "done", data: unknown) => void;

function eventStream(run: (send: Send) => Promise<void>, onCancel: () => void): Response {
  const encoder = new TextEncoder();
  let open = true;
  const body = new ReadableStream({
    async start(controller) {
      await run((event, data) => {
        if (open) controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
      });
      if (open) controller.close();
    },
    cancel() {
      open = false;
      onCancel();
    },
  });
  return new Response(body, {
    headers: { "content-type": "text/event-stream; charset=utf-8", "cache-control": "no-cache, no-transform" },
  });
}

export async function POST(request: Request): Promise<Response> {
  const started = performance.now();
  const body = await readBody(request, askSchema);
  if ("response" in body) return body.response;
  const { question, lecture, language, mode } = body.data;

  let index: IndexStore;
  try {
    index = getIndex();
  } catch {
    console.error("index_error");
    return fail("INDEX_ERROR", "The lecture index isn't available right now.");
  }
  if (lecture !== null && !index.lectureById.has(lecture)) return fail("BAD_INPUT", "That lecture doesn't exist.");

  const stop = new AbortController();
  const signal = AbortSignal.any([stop.signal, request.signal, AbortSignal.timeout(TIME_LIMIT_MS)]);
  const cancel = () => stop.abort();
  const done = () => ({ totalMs: Math.round(performance.now() - started) });

  const key = cacheKey({ question, lecture, language, mode, indexVersion: index.meta.version });
  const saved = lecture === null && language === "en" && mode === "full" ? savedFor(question) : undefined;
  const stored = saved ?? (await readCache(key));
  if (stored) {
    return eventStream(async (send) => {
      send("moments", stored.moments);
      send("answer", { ...stored.answer, cached: true, key });
      send("done", done());
    }, cancel);
  }

  const limit = await countVisitor(visitorId(request.headers));
  if (!limit.ok) return fail("RATE_LIMITED", limit.message, limit.retryAfter);

  let searchQuery = question;
  let translateMs = 0;
  let answerTaken = false;
  if (language !== "en") {
    // Translating uses the same model quota as answering, so both share one unit of the daily cap.
    answerTaken = await takeAnswer();
    const from = performance.now();
    const translated = answerTaken ? await translate(question, translateModels(), signal) : null;
    translateMs = Math.round(performance.now() - from);
    if (!translated) return fail("TRANSLATION_DOWN", "We couldn't translate your question. Try asking it in English.");
    searchQuery = translated;
  }

  let result: SearchResult;
  try {
    result = await search(index, searchQuery, { embed, rerank }, { mode, lecture, signal });
  } catch (error) {
    console.error(error instanceof SearchDown ? "search_down" : "search_error");
    return fail("SEARCH_DOWN", "Search isn't working right now. Try again in a minute, or open a saved example.");
  }
  const { topScore, ...found } = result;
  const moments: MomentsEvent = {
    ...found,
    timings: { ...found.timings, translateMs },
    ...(language !== "en" ? { searchedAs: searchQuery } : {}),
  };

  return eventStream(async (send) => {
    send("moments", moments);
    const base = { sentences: [], model: null, cached: false, removed: 0, key };
    let answer: AnswerEvent = { ...base, status: "moments_only" };
    try {
      const weak = env.rerankMinScore !== null && topScore !== null && topScore < env.rerankMinScore;
      if (weak || moments.moments.length === 0) {
        answer = { ...base, status: "not_covered" };
      } else {
        const models = answerModels();
        if (models.length > 0 && (answerTaken || (await takeAnswer()))) {
          const written = await writeAnswer(question, language, moments.moments, index.lectureById, models, signal);
          if (written) answer = { ...base, ...written.value, model: written.model };
        }
      }
    } catch {
      console.error("answer_error");
    }
    send("answer", answer);
    // A result from a degraded search or a paused model should not be remembered for 30 days.
    if (answer.status !== "moments_only" && moments.notices.length === 0) {
      await writeCache(key, { moments, answer });
    }
    send("done", done());
  }, cancel);
}

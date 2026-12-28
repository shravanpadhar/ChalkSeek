import { answerModels, writeQuiz } from "@/lib/ai/answer";
import { fail, readBody } from "@/lib/http";
import { getIndex, type IndexStore } from "@/lib/index-store";
import { countVisitor, takeAnswer, visitorId } from "@/lib/limits";
import { quizSchema } from "@/lib/schemas";

export const maxDuration = 60;

export async function POST(request: Request): Promise<Response> {
  const body = await readBody(request, quizSchema);
  if ("response" in body) return body.response;

  let index: IndexStore;
  try {
    index = getIndex();
  } catch {
    return fail("INDEX_ERROR", "The lecture index isn't available right now.");
  }
  const rows = body.data.lines.map((id) => index.lineById.get(id));
  if (rows.some((row) => !row)) return fail("BAD_INPUT", "Something in that request isn't valid.");

  const limit = await countVisitor(visitorId(request.headers));
  if (!limit.ok) return fail("RATE_LIMITED", limit.message, limit.retryAfter);

  const models = answerModels();
  const questions = models.length > 0 && (await takeAnswer())
    ? await writeQuiz(
        rows.map((row) => ({ id: row![0], start: row![1], end: row![2], text: row![3] })),
        body.data.language, index.lectureById, models,
        AbortSignal.any([request.signal, AbortSignal.timeout(45_000)]),
      )
    : null;
  if (!questions) return fail("QUIZ_DOWN", "Quizzes are paused right now. Try again later.");
  return Response.json({ questions }, { headers: { "cache-control": "no-store" } });
}

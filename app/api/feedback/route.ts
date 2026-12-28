import { query } from "@/lib/db";
import { fail, readBody } from "@/lib/http";
import { countFeedback, visitorId } from "@/lib/limits";
import { feedbackSchema } from "@/lib/schemas";

export async function POST(request: Request): Promise<Response> {
  const body = await readBody(request, feedbackSchema);
  if ("response" in body) return body.response;
  const { key, helpful, reason } = body.data;
  const saved = (await countFeedback(visitorId(request.headers)))
    && (await query("insert into feedback (cache_key, helpful, reason) values ($1, $2, $3)", [key, helpful, reason]));
  if (!saved) return fail("FEEDBACK_DOWN", "Your feedback couldn't be saved.");
  return new Response(null, { status: 204 });
}

import "server-only";
import { env } from "../env";
import { postJson, ProviderError } from "./http";
import type { Prompt } from "./prompts";

export async function groq(model: string, prompt: Prompt, timeoutMs: number, signal?: AbortSignal): Promise<string> {
  if (!env.groqKey) throw new ProviderError("groq", "no_key");
  const json = (await postJson(
    "groq", "https://api.groq.com/openai/v1/chat/completions",
    { authorization: `Bearer ${env.groqKey}` },
    {
      model,
      max_completion_tokens: 1500,
      response_format: { type: "json_object" },
      messages: [
        // JSON mode does not see the schema, so the prompt has to spell it out.
        { role: "system", content: `${prompt.system}\n\nReply with JSON that matches this schema:\n${JSON.stringify(prompt.schema)}` },
        { role: "user", content: prompt.user },
      ],
    },
    timeoutMs, signal,
  )) as { choices?: { message?: { content?: unknown } }[] } | null;
  const text = json?.choices?.[0]?.message?.content;
  if (typeof text !== "string" || !text) throw new ProviderError("groq", "shape");
  return text;
}

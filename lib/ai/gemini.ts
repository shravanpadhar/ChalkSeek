import "server-only";
import { env } from "../env";
import { postJson, ProviderError } from "./http";
import type { Prompt } from "./prompts";

/** Only this model gets a thinking setting. Others may answer 400 to it. */
const LOW_THINKING = "gemini-3.8-flash";

export async function gemini(model: string, prompt: Prompt, timeoutMs: number, signal?: AbortSignal): Promise<string> {
  if (!env.geminiKey) throw new ProviderError("gemini", "no_key");
  const json = (await postJson(
    "gemini",
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    { "x-goog-api-key": env.geminiKey },
    {
      systemInstruction: { parts: [{ text: prompt.system }] },
      contents: [{ role: "user", parts: [{ text: prompt.user }] }],
      generationConfig: {
        maxOutputTokens: 1500,
        responseMimeType: "application/json",
        responseJsonSchema: prompt.schema,
        ...(model === LOW_THINKING ? { thinkingConfig: { thinkingLevel: "low" } } : {}),
      },
    },
    timeoutMs, signal,
  )) as { candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] } }[] } | null;
  const parts = json?.candidates?.[0]?.content?.parts;
  const text = Array.isArray(parts) ? parts.filter((p) => !p.thought).map((p) => p.text ?? "").join("") : "";
  if (!text) throw new ProviderError("gemini", "shape");
  return text;
}

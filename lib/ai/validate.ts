// lib/ai/validate.ts
export type Sentence = { text: string; lines: string[] };
export type Answer = { status: "answered" | "not_covered"; sentences: Sentence[]; removed: number };

export function checkAnswer(raw: unknown, allowed: ReadonlySet<string>): Answer {
  const input = raw as { status?: unknown; sentences?: unknown } | null;
  if (!input || (input.status !== "answered" && input.status !== "not_covered") || !Array.isArray(input.sentences)) {
    throw new Error("Model output has the wrong shape");
  }
  if (input.status === "not_covered") return { status: "not_covered", sentences: [], removed: 0 };

  const sentences: Sentence[] = [];
  for (const item of input.sentences as Partial<Sentence>[]) {
    const text = typeof item?.text === "string" ? item.text.trim() : "";
    const ids = Array.isArray(item?.lines) ? item.lines.filter((id) => allowed.has(id)) : [];
    const lines = [...new Set(ids)].slice(0, 3);
    if (text && lines.length > 0) sentences.push({ text, lines });
  }
  return {
    status: sentences.length > 0 ? "answered" : "not_covered",
    sentences: sentences.slice(0, 5),
    removed: input.sentences.length - sentences.length,
  };
}

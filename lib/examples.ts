import "server-only";
import { normalise } from "./cache";
import { savedAnswers } from "./demo";
import { EXAMPLES, type Example } from "./site";

/** Saved answers open for free. Other examples only fill in the question. */
export function exampleLinks(): Example[] {
  const saved = savedAnswers().map((s) => ({ question: s.question, href: `/ask?demo=${encodeURIComponent(s.slug)}`, saved: true }));
  const have = new Set(saved.map((s) => normalise(s.question)));
  const rest = EXAMPLES.filter((q) => !have.has(normalise(q)))
    .map((q) => ({ question: q, href: `/ask?q=${encodeURIComponent(q)}`, saved: false }));
  return [...saved, ...rest];
}

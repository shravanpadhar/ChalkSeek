import { tokenize } from "@/lib/retrieval/core";

/** Marks words that also appear in the query. Splits text, never builds HTML from it. */
export default function Highlight({ text, query }: { text: string; query: string }) {
  const wanted = new Set(tokenize(query));
  if (wanted.size === 0) return text;
  return text.split(/([\p{L}\p{M}\p{N}]+\*?)/u).map((part, i) =>
    i % 2 === 1 && wanted.has(part.toLowerCase()) ? <mark key={i}>{part}</mark> : part);
}

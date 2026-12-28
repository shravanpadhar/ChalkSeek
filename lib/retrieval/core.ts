// lib/retrieval/core.ts
export type Hit = { i: number; score: number };

const STOP = new Set(
  "a an and are as at be but by do does for from how i in is it its of on or that the this to was what when where which who why with you".split(" "),
);

export function tokenize(text: string): string[] {
  const words = text.toLowerCase().match(/[\p{L}\p{M}\p{N}]+\*?/gu) ?? [];
  return words.filter((w) => !STOP.has(w));
}

export function topK(scores: ArrayLike<number>, k: number, allow?: (i: number) => boolean): Hit[] {
  const hits: Hit[] = [];
  for (let i = 0; i < scores.length; i++) {
    if (allow && !allow(i)) continue;
    hits.push({ i, score: scores[i] });
  }
  return hits.sort((a, b) => b.score - a.score || a.i - b.i).slice(0, k);
}

export class Bm25 {
  private postings = new Map<string, [number, number][]>();
  private lengths: number[] = [];
  private average = 0;
  private k1: number;
  private b: number;

  constructor(docs: string[], k1 = 1.2, b = 0.75) {
    this.k1 = k1;
    this.b = b;
    docs.forEach((doc, i) => {
      const counts = new Map<string, number>();
      const tokens = tokenize(doc);
      for (const t of tokens) counts.set(t, (counts.get(t) ?? 0) + 1);
      for (const [t, n] of counts) {
        const list = this.postings.get(t) ?? [];
        list.push([i, n]);
        this.postings.set(t, list);
      }
      this.lengths.push(tokens.length);
    });
    this.average = this.lengths.reduce((a, n) => a + n, 0) / Math.max(1, docs.length);
  }

  search(query: string, k: number, allow?: (i: number) => boolean): Hit[] {
    const scores = new Float64Array(this.lengths.length);
    for (const term of new Set(tokenize(query))) {
      const list = this.postings.get(term);
      if (!list) continue;
      const idf = Math.log(1 + (this.lengths.length - list.length + 0.5) / (list.length + 0.5));
      for (const [i, n] of list) {
        const norm = this.k1 * (1 - this.b + (this.b * this.lengths[i]) / this.average);
        scores[i] += (idf * n * (this.k1 + 1)) / (n + norm);
      }
    }
    return topK(scores, k, allow).filter((h) => h.score > 0);
  }
}

export function denseSearch(
  query: ArrayLike<number>, vectors: Int8Array, dim: number, k: number, allow?: (i: number) => boolean,
): Hit[] {
  if (query.length !== dim || vectors.length % dim !== 0) throw new Error("Vector size mismatch");
  let qNorm = 0;
  for (let d = 0; d < dim; d++) qNorm += query[d] * query[d];
  qNorm = Math.sqrt(qNorm);
  const scores = new Float64Array(vectors.length / dim);
  for (let i = 0; i < scores.length; i++) {
    let dot = 0;
    let norm = 0;
    for (let d = 0; d < dim; d++) {
      const v = vectors[i * dim + d];
      dot += query[d] * v;
      norm += v * v;
    }
    scores[i] = dot / (qNorm * Math.sqrt(norm) || 1);
  }
  return topK(scores, k, allow);
}

export function fuse(lists: Hit[][], k: number, c = 60): Hit[] {
  const total = new Map<number, number>();
  for (const list of lists) {
    list.forEach((hit, rank) => total.set(hit.i, (total.get(hit.i) ?? 0) + 1 / (c + rank + 1)));
  }
  return [...total].map(([i, score]) => ({ i, score }))
    .sort((a, b) => b.score - a.score || a.i - b.i)
    .slice(0, k);
}

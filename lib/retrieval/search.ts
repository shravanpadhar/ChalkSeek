import type { IndexStore } from "../index-store";
import type { Candidate, Mode, Moment, MomentsEvent, Notice, Ranks } from "../types";
import { denseSearch, fuse, type Hit } from "./core";

export const FIRST_STAGE = 40;
export const RERANK_POOL = 30;
export const KEEP = 6;

export type SearchDeps = {
  embed(texts: string[], signal?: AbortSignal): Promise<number[][]>;
  rerank(query: string, texts: string[], signal?: AbortSignal): Promise<number[]>;
};
export type SearchOptions = { mode: Mode; lecture: string | null; signal?: AbortSignal };
export type SearchResult = Omit<MomentsEvent, "searchedAs"> & {
  /** Best reranker score, or null when the reranker did not run. */
  topScore: number | null;
};

export class SearchDown extends Error {}

type Span = { lecture: string; start: number; end: number };

export function chunkSpan(index: IndexStore, i: number): Span {
  const [, lecture, first, last] = index.chunks[i];
  return { lecture, start: index.lines[first][1], end: index.lines[last][2] };
}

/** Walk from best to worst and drop a chunk if a better one already covers more than half of its time. */
export function dropOverlaps(index: IndexStore, order: number[], keep: number): number[] {
  const kept: { i: number; span: Span }[] = [];
  for (const i of order) {
    if (kept.length === keep) break;
    const span = chunkSpan(index, i);
    const covered = kept.some(({ span: better }) => {
      if (better.lecture !== span.lecture) return false;
      const shared = Math.min(better.end, span.end) - Math.max(better.start, span.start);
      return shared > (span.end - span.start) / 2;
    });
    if (!covered) kept.push({ i, span });
  }
  return kept.map((k) => k.i);
}

export async function search(
  index: IndexStore, query: string, deps: SearchDeps, options: SearchOptions,
): Promise<SearchResult> {
  const notices: Notice[] = [];
  const { lecture, signal } = options;
  const allow = lecture ? (i: number) => index.chunks[i][1] === lecture : undefined;

  let mark = performance.now();
  const lap = () => {
    const now = performance.now();
    const ms = Math.round(now - mark);
    mark = now;
    return ms;
  };

  let vector: number[] | null = null;
  try {
    [vector] = await deps.embed([query], signal);
  } catch {
    notices.push("embed_failed");
  }
  const embedMs = lap();

  const dense = vector ? denseSearch(vector, index.vectors, index.meta.dim, FIRST_STAGE, allow) : [];
  // Dense-only mode still falls back to keywords when there is no vector to search with.
  const bm25 = options.mode === "full" || !vector ? index.bm25.search(query, FIRST_STAGE, allow) : [];
  if (!vector && bm25.length === 0) throw new SearchDown("Dense and keyword search both failed");
  const fused = options.mode === "full" ? fuse([dense, bm25], RERANK_POOL) : [];
  const pool = (options.mode === "full" ? fused : vector ? dense : bm25).slice(0, RERANK_POOL).map((h) => h.i);
  const searchMs = lap();

  let scores: Map<number, number> | null = null;
  let order = pool;
  if (options.mode === "full" && pool.length > 0) {
    try {
      const result = await deps.rerank(query, pool.map((i) => index.texts[i]), signal);
      scores = new Map(pool.map((i, n) => [i, result[n]]));
      order = [...pool].sort((a, b) => scores!.get(b)! - scores!.get(a)!);
    } catch {
      notices.push("rerank_failed");
    }
  }
  const rerankMs = lap();

  const rankIn = (hits: Hit[]) => new Map(hits.map((h, n) => [h.i, n + 1]));
  const denseRank = rankIn(dense), bm25Rank = rankIn(bm25), fusedRank = rankIn(fused);
  const kept = dropOverlaps(index, order, KEEP);
  const used = new Set(kept);

  const candidate = (i: number, position: number): Candidate => {
    const ranks: Ranks = {
      dense: denseRank.get(i) ?? null,
      bm25: bm25Rank.get(i) ?? null,
      fused: fusedRank.get(i) ?? null,
      rerank: scores ? position + 1 : null,
    };
    return {
      chunkId: index.chunks[i][0], ...chunkSpan(index, i),
      ranks, rerankScore: scores?.get(i) ?? null, used: used.has(i),
    };
  };
  const candidates = order.map(candidate);
  const moments = kept.map((i): Moment => {
    const { used: _used, ...rest } = candidates[order.indexOf(i)];
    void _used;
    const [, , first, last] = index.chunks[i];
    return {
      ...rest,
      lines: index.lines.slice(first, last + 1).map(([id, start, end, text]) => ({ id, start, end, text })),
    };
  });

  return {
    moments, candidates, notices,
    timings: { translateMs: 0, embedMs, searchMs, rerankMs },
    topScore: scores && order.length > 0 ? scores.get(order[0])! : null,
  };
}

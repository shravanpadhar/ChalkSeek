import { describe, expect, it } from "vitest";
import { buildStore } from "@/lib/index-store";
import { Bm25, denseSearch, fuse, tokenize, topK } from "@/lib/retrieval/core";
import { dropOverlaps, search, SearchDown } from "@/lib/retrieval/search";
import { fakeEmbed, fakeRerank, fixtureParts } from "./fixtures/make";

const parts = fixtureParts();
const meta = { version: "t", embedding: "t", dim: 1024, lectures: 23, lines: 0, chunks: 0, sha256: {} };
const index = buildStore(meta, parts.lectures, parts.lines, parts.chunks, parts.vectors);
const deps = { embed: fakeEmbed, rerank: fakeRerank };
const down = async () => { throw new Error("down"); };
const full = { mode: "full", lecture: null } as const;

describe("core", () => {
  it("keeps A* apart from the word a", () => {
    expect(tokenize("What is A* and a star?")).toEqual(["a*", "star"]);
    expect(tokenize("कर्नल ट्रिक")).toEqual(["कर्नल", "ट्रिक"]);
  });
  it("breaks ties by position", () => {
    expect(topK([1, 2, 2, 0], 3).map((h) => h.i)).toEqual([1, 2, 0]);
  });
  it("finds nothing for empty or stop-word queries", () => {
    const bm25 = new Bm25(["the search", "a tree"]);
    expect(bm25.search("", 5)).toEqual([]);
    expect(bm25.search("what is the", 5)).toEqual([]);
    expect(new Bm25([]).search("tree", 5)).toEqual([]);
  });
  it("ranks rare words and short documents higher in BM25", () => {
    const bm25 = new Bm25(["kernel trick", "kernel kernel margin margin margin street", "tree search", "tree tree"]);
    expect(bm25.search("kernel trick", 5).map((h) => h.i)).toEqual([0, 1]);
  });
  it("refuses vectors of the wrong size", () => {
    expect(() => denseSearch([1, 2], new Int8Array(6), 3, 1)).toThrow("Vector size mismatch");
    expect(() => denseSearch([1, 2, 3], new Int8Array(7), 3, 1)).toThrow("Vector size mismatch");
  });
  it("ranks by angle, not length", () => {
    expect(denseSearch([1, 0], Int8Array.from([100, 100, 10, 0]), 2, 2)[0].i).toBe(1);
  });
  it("fuses by rank", () => {
    const hit = (i: number) => ({ i, score: 0 });
    const out = fuse([[hit(1), hit(2)], [hit(2), hit(3)]], 3);
    expect(out.map((h) => h.i)).toEqual([2, 1, 3]);
    expect(out[0].score).toBeCloseTo(1 / 62 + 1 / 61);
  });
});

describe("search", () => {
  it("finds the right lecture and reports every rank", async () => {
    const r = await search(index, "How does alpha-beta pruning avoid extra work?", deps, full);
    expect(r.moments[0].lecture).toBe("06");
    expect(r.moments.length).toBeLessThanOrEqual(6);
    expect(r.candidates).toHaveLength(30);
    expect(r.candidates.filter((c) => c.used).map((c) => c.chunkId)).toEqual(r.moments.map((m) => m.chunkId));
    expect(r.moments[0].ranks.rerank).toBe(1);
    expect(r.topScore).toBe(r.candidates[0].rerankScore);
  });
  it("searches one lecture when asked", async () => {
    const r = await search(index, "alpha-beta pruning", deps, { mode: "full", lecture: "12A" });
    expect(new Set(r.candidates.map((c) => c.lecture))).toEqual(new Set(["12A"]));
  });
  it("uses neither BM25 nor the reranker in dense mode", async () => {
    const r = await search(index, "boosting", { embed: fakeEmbed, rerank: down }, { mode: "dense", lecture: null });
    expect(r.notices).toEqual([]);
    expect(r.topScore).toBeNull();
    expect(r.candidates.every((c) => c.ranks.dense && !c.ranks.bm25 && !c.ranks.rerank)).toBe(true);
  });
  it("falls back to keywords when embedding fails", async () => {
    const r = await search(index, "boosting", { embed: down, rerank: fakeRerank }, full);
    expect(r.notices).toEqual(["embed_failed"]);
    expect(r.moments[0].lecture).toBe("17");
  });
  it("keeps fusion order when the reranker fails", async () => {
    const r = await search(index, "boosting", { embed: fakeEmbed, rerank: down }, full);
    expect(r.notices).toEqual(["rerank_failed"]);
    expect(r.topScore).toBeNull();
    expect(r.candidates.map((c) => c.ranks.fused)).toEqual(r.candidates.map((_, i) => i + 1));
  });
  it("reports failure only when both searches fail", async () => {
    await expect(search(index, "zzzz", { embed: down, rerank: fakeRerank }, full)).rejects.toBeInstanceOf(SearchDown);
  });
  it("drops a chunk that is mostly covered by a better one", () => {
    const lines = [[0, 60], [20, 80], [40, 100], [0, 60]].map(([a, b], i) => [`${i === 3 ? "02" : "01"}:${i}`, a, b, "x"] as [string, number, number, string]);
    const chunks = lines.map((l, i) => [`c${i}`, l[0].slice(0, 2), i, i] as [string, string, number, number]);
    const small = buildStore({ ...meta, dim: 1 }, parts.lectures, lines, chunks, new Int8Array(4));
    expect(dropOverlaps(small, [0, 1, 2, 3], 6)).toEqual([0, 2, 3]);
  });
});

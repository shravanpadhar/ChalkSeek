/**
 * Compares four retrieval systems on the test split, and tunes the refusal threshold on dev only.
 *   npm run eval:retrieval
 *   npm run eval:retrieval -- --questions eval/questions.hi.jsonl --out hindi
 */
import { existsSync, readFileSync } from "node:fs";
import { translate, translateModels } from "../lib/ai/answer";
import { embed, EMBED_MODEL, rerank, RERANK_MODEL } from "../lib/ai/cloudflare";
import { getIndex } from "../lib/index-store";
import type { Difference, Metric, RetrievalResults, SystemResult } from "../lib/results";
import { denseSearch, fuse } from "../lib/retrieval/core";
import { chunkSpan, dropOverlaps, FIRST_STAGE, RERANK_POOL, search } from "../lib/retrieval/search";
import { bestThreshold, bootstrap, compare, estimateTokens, mean, median, scoreQuestion, type QuestionScore, type Result } from "./score";
import { loadQuestions, option, pool, retry, runInfo, save, sleep, type Question } from "./shared";

const file = option("questions") ?? "eval/questions.jsonl";
const out = option("out") ?? "retrieval";
const DEPTH = 20;
const NAMES = {
  A: "Raw Whisper segments, dense only",
  B: "ChalkSeek chunks, dense only",
  C: "B plus BM25 and rank fusion",
  D: "C plus reranker (live system)",
} as const;
type SystemId = keyof typeof NAMES;
const IDS = Object.keys(NAMES) as SystemId[];

const index = getIndex();
const questions = loadQuestions(file, index);
const segments = JSON.parse(readFileSync("eval/baseline/segments.json", "utf8")) as [string, number, number, string][];
const bytes = readFileSync("eval/baseline/vectors.i8.bin");
const segmentVectors = new Int8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength);
if (segmentVectors.length !== segments.length * index.meta.dim) throw new Error("eval/baseline is damaged");

const queries: string[] = [];
for (const q of questions) {
  if (q.language === "en") {
    queries.push(q.question);
    continue;
  }
  const english = await translate(q.question, translateModels());
  if (!english) throw new Error(`Could not translate ${q.id}. Try again when the model quota resets.`);
  queries.push(english);
  await sleep(6000); // stay near 10 requests a minute
}

const vectors: number[][] = [];
for (let i = 0; i < queries.length; i += 50) vectors.push(...(await retry(() => embed(queries.slice(i, i + 50)))));

const fromChunks = (order: number[]): Result[] =>
  dropOverlaps(index, order, DEPTH).map((i) => ({ ...chunkSpan(index, i), tokens: estimateTokens(index.texts[i]) }));
const position = new Map(index.chunks.map((c, i) => [c[0], i]));

type Row = { q: Question; topScore: number; results: Record<SystemId, Result[]>; scores: Record<SystemId, QuestionScore> };
const rows: Row[] = await pool(questions.map((q, i) => ({ q, query: queries[i], vector: vectors[i] })), 4, async ({ q, query, vector }) => {
  const dense = denseSearch(vector, index.vectors, index.meta.dim, FIRST_STAGE);
  // The live search function itself, with the vector we already have. Any failed step stops the run.
  const live = await retry(async () => {
    const r = await search(index, query, { embed: async () => [vector], rerank }, { mode: "full", lecture: null });
    if (r.notices.length > 0 || r.topScore === null) throw new Error("The reranker failed");
    return r;
  });
  const results: Record<SystemId, Result[]> = {
    A: denseSearch(vector, segmentVectors, index.meta.dim, FIRST_STAGE).map(({ i }) => {
      const [lecture, start, end, text] = segments[i];
      return { lecture, start, end, tokens: estimateTokens(text) };
    }),
    B: fromChunks(dense.map((h) => h.i)),
    C: fromChunks(fuse([dense, index.bm25.search(query, FIRST_STAGE)], RERANK_POOL).map((h) => h.i)),
    D: fromChunks(live.candidates.map((c) => position.get(c.chunkId)!)),
  };
  const scores = Object.fromEntries(IDS.map((id) => [id, scoreQuestion(results[id], q.spans)])) as Row["scores"];
  return { q, topScore: live.topScore!, results, scores };
});

const pick = (split: string, answerable: boolean) => rows.filter((r) => r.q.split === split && r.q.answerable === answerable);
const test = pick("test", true);
const testOff = pick("test", false);

let threshold: RetrievalResults["threshold"] = null;
const main = "data/results/retrieval.json";
if (out === "retrieval") {
  const [on, off] = [pick("dev", true), pick("dev", false)];
  const best = bestThreshold(on.map((r) => r.topScore), off.map((r) => r.topScore));
  if (best) threshold = { value: best.value, devBalancedAccuracy: best.balancedAccuracy, devQuestions: on.length + off.length };
} else if (existsSync(main)) {
  threshold = (JSON.parse(readFileSync(main, "utf8")) as RetrievalResults).threshold;
}

const share = (list: Row[], id: SystemId, metric: Exclude<Metric, "seek">) => bootstrap(list.map((r) => r.scores[id][metric]), mean);
const systems: SystemResult[] = IDS.map((id) => ({
  id, name: NAMES[id],
  metrics: {
    hit1: share(test, id, "hit1"), hit5: share(test, id, "hit5"),
    mrr10: share(test, id, "mrr10"), recall1500: share(test, id, "recall1500"),
    seek: bootstrap(test.map((r) => r.scores[id].seek).filter((s) => s !== null), median),
  },
}));

const pairs: [SystemId, SystemId][] = [["A", "B"], ["B", "C"], ["C", "D"], ["A", "D"]];
const differences: Difference[] = pairs.flatMap(([from, to]) => (["hit5", "mrr10", "recall1500"] as const).flatMap((metric) => {
  const result = compare(test.map((r) => r.scores[from][metric]), test.map((r) => r.scores[to][metric]));
  return result ? [{ from, to, metric, ...result }] : [];
}));

const refusedShare = (list: Row[]) => bootstrap(list.map((r) => Number(r.topScore < threshold!.value)), mean);
const results: RetrievalResults = {
  run: runInfo(index, [EMBED_MODEL, RERANK_MODEL]),
  questions: { answerable: test.length, notCovered: testOff.length },
  threshold, systems, differences,
  refusal: threshold && { notCoveredRefused: refusedShare(testOff), answerableRefused: refusedShare(test) },
};
save(`data/results/${out}.json`, results);
save(`eval/out/${out}-misses.json`, test.filter((r) => !r.scores.D.hit5).map((r) => ({
  id: r.q.id, question: r.q.question, correct: r.q.spans, topThree: r.results.D.slice(0, 3), foundBy: IDS.filter((id) => r.scores[id].hit5),
})));

console.table(Object.fromEntries(systems.map((s) => [s.id, Object.fromEntries(Object.entries(s.metrics).map(([k, v]) => [k, v && Number(v.value.toFixed(3))]))])));
if (threshold && out === "retrieval") console.log(`Set RERANK_MIN_SCORE=${threshold.value.toFixed(6)} (tuned on dev)`);

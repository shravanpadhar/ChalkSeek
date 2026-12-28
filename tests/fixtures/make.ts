/** Builds a small, made-up course. None of this text comes from a real lecture. */
import { createHash } from "node:crypto";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { cacheKey } from "../../lib/cache";
import { buildStore } from "../../lib/index-store";
import type { RetrievalResults, Stat } from "../../lib/results";
import { tokenize } from "../../lib/retrieval/core";
import { search } from "../../lib/retrieval/search";
import type { ChunkRow, IndexMeta, Lecture, LineRow, SavedAnswer } from "../../lib/types";

export const FIXTURE_DIR = path.resolve("tests/fixtures/data");
const DIM = 1024;

const TOPICS = [
  "goal trees", "problem reduction", "expert systems", "hill climbing", "A* search", "alpha-beta pruning", "line drawings",
  "domain reduction", "object recognition", "nearest neighbors", "identification trees", "back propagation", "deep networks",
  "genetic algorithms", "phonology", "near misses", "support vector machines and the kernel trick", "boosting weak classifiers",
  "trajectories", "subsumption", "Bayes nets", "naive inference", "cross-modal coupling",
];
const IDS = [...Array.from({ length: 11 }, (_, i) => String(i + 1).padStart(2, "0")), "12A", "12B", "13", "14", "15", "16", "17", "18", "19", "21", "22", "23"];
const SAY = [
  (t: string) => `Test sentence: today we look at ${t}.`,
  (t: string) => `Made-up line about why ${t} can avoid extra work.`,
  () => "This filler line says nothing useful, on purpose.",
  (t: string) => `Pretend the lecturer writes an example of ${t} on the board.`,
  () => "Another filler line, a bit longer than the others, so that the layout has something to wrap on a small screen.",
];

/** Words hashed into buckets. Similar text gets a similar vector, which is all the tests need. */
export function fakeVector(text: string, dim = DIM): number[] {
  const v = new Array<number>(dim).fill(0.01);
  for (const t of tokenize(text)) v[createHash("md5").update(t).digest().readUInt16LE(0) % dim]++;
  return v;
}
export const fakeEmbed = async (texts: string[]) => texts.map((t) => fakeVector(t));
/** Share of the question's words found in the text. */
export const fakeRerank = async (query: string, texts: string[]) => {
  const words = tokenize(query);
  return texts.map((t) => {
    const have = new Set(tokenize(t));
    return words.filter((w) => have.has(w)).length / Math.max(1, words.length);
  });
};

export function fixtureParts() {
  const lectures: Lecture[] = IDS.map((id, i) => ({
    id, title: `Test: ${TOPICS[i]}`, youtube: `TESTVIDEO${id.padStart(2, "0")}`.padEnd(11, "0").slice(0, 11),
    page: "https://ocw.mit.edu/", video: `https://archive.org/download/chalkseek-test/${id}.mp4`,
    duration: 1500 + ((i * 137) % 400),
    youtubeOffset: id === "02" ? null : 2, ...(id === "03" ? { player: "archive" as const } : {}),
  }));
  const lines: LineRow[] = [];
  const chunks: ChunkRow[] = [];
  lectures.forEach((lecture, n) => {
    const first = lines.length;
    for (let i = 0; i < 60; i++) {
      // Only one stretch of each lecture is about its topic.
      const near = i >= 20 + (n % 10) && i < 28 + (n % 10);
      const text = near ? SAY[i % SAY.length](TOPICS[n]) : SAY[i % 2 ? 2 : 4]("");
      lines.push([`${lecture.id}:${String(i).padStart(4, "0")}`, i * 20 + 0.5, i * 20 + 19, text]);
    }
    for (let i = 0; i < 58; i += 2) chunks.push([`${lecture.id}-${String(i / 2).padStart(3, "0")}`, lecture.id, first + i, first + i + 2]);
  });
  const titles = new Map(lectures.map((l) => [l.id, l.title]));
  const vectors = Int8Array.from(chunks.flatMap(([, lecture, a, b]) => {
    const v = fakeVector(`${titles.get(lecture)}\n${lines.slice(a, b + 1).map((l) => l[3]).join(" ")}`);
    const top = Math.max(...v);
    return v.map((x) => Math.round((x / top) * 127));
  }));
  return { lectures, lines, chunks, vectors };
}

const stat = (value: number, spread = 0.08): Stat => ({ value, low: value - spread, high: value + spread, n: 10 });
const RESULTS: RetrievalResults = {
  run: { commit: "0000000", date: "2000-01-01T00:00:00.000Z", indexVersion: "test-data", models: ["test"] },
  questions: { answerable: 10, notCovered: 5 },
  threshold: { value: 0.5, devBalancedAccuracy: 0.5, devQuestions: 5 },
  systems: (["A", "B", "C", "D"] as const).map((id, i) => ({
    id, name: `Test system ${id}`,
    metrics: { hit1: stat(0.1 + i / 10), hit5: stat(0.2 + i / 10), mrr10: stat(0.15 + i / 10), recall1500: stat(0.2 + i / 10), seek: i ? stat(20 - i, 4) : null },
  })),
  differences: [
    { from: "A", to: "B", metric: "hit5", change: stat(0.1), clear: true },
    { from: "B", to: "C", metric: "hit5", change: stat(0.02), clear: false },
  ],
  refusal: { notCoveredRefused: stat(0.5), answerableRefused: stat(0.1) },
};

export async function writeFixture(dir = FIXTURE_DIR): Promise<string> {
  // This folder holds generated files only.
  rmSync(dir, { recursive: true, force: true });
  for (const d of ["index", "demo", "results"]) mkdirSync(path.join(dir, d), { recursive: true });
  const { lectures, lines, chunks, vectors } = fixtureParts();
  const files: Record<string, string | Uint8Array> = {
    "lines.json": JSON.stringify(lines), "chunks.json": JSON.stringify(chunks), "vectors.i8.bin": new Uint8Array(vectors.buffer),
  };
  const sha256 = Object.fromEntries(Object.entries(files).map(([n, d]) => [n, createHash("sha256").update(d).digest("hex")]));
  const meta: IndexMeta = {
    version: "test-data", embedding: "test", dim: DIM, lectures: lectures.length, lines: lines.length, chunks: chunks.length, sha256,
  };
  for (const [name, data] of Object.entries(files)) writeFileSync(path.join(dir, "index", name), data);
  writeFileSync(path.join(dir, "index/lectures.json"), JSON.stringify(lectures));
  writeFileSync(path.join(dir, "index/meta.json"), JSON.stringify(meta));

  const index = buildStore(meta, lectures, lines, chunks, vectors);
  for (const [slug, question, approved] of [
    ["1-alpha-beta", "How does alpha-beta pruning avoid extra work?", true],
    ["2-kernel-trick", "What is the kernel trick in support vector machines?", false],
  ] as const) {
    const { topScore: _top, ...moments } = await search(index, question, { embed: fakeEmbed, rerank: fakeRerank }, { mode: "full", lecture: null });
    void _top;
    const [a, b] = moments.moments;
    const saved: SavedAnswer = {
      slug, question, language: "en", approved, createdAt: "2000-01-01T00:00:00.000Z", indexVersion: meta.version, moments,
      answer: {
        status: "answered", model: "test-model", cached: true, removed: 1,
        key: cacheKey({ question, lecture: null, language: "en", mode: "full", indexVersion: meta.version }),
        sentences: [
          { text: "This is a made-up answer that exists to test the page.", lines: [a.lines[0].id, a.lines[1].id] },
          { text: "Its second sentence links to a different moment.", lines: [b.lines[0].id] },
        ],
      },
    };
    writeFileSync(path.join(dir, "demo", `${slug}.json`), JSON.stringify(saved));
  }
  writeFileSync(path.join(dir, "results/retrieval.json"), JSON.stringify(RESULTS));
  return dir;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) console.log(await writeFixture());

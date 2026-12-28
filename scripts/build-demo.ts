/**
 * Writes the eight saved answers to data/demo with "approved": false.
 * Read each one, play its citations, then set "approved": true. Only approved answers are shown.
 * Approved files are kept as they are. Delete a file to make it again.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { answerModels, writeAnswer } from "../lib/ai/answer";
import { embed, rerank } from "../lib/ai/cloudflare";
import { cacheKey } from "../lib/cache";
import { getIndex } from "../lib/index-store";
import { search } from "../lib/retrieval/search";
import type { SavedAnswer } from "../lib/types";

const QUESTIONS: [slug: string, question: string][] = [
  ["1-alpha-beta", "How does alpha-beta pruning avoid extra work?"],
  ["2-kernel-trick", "What is the kernel trick in support vector machines?"],
  ["3-boosting", "Why does boosting combine weak classifiers?"],
  ["4-back-propagation", "How does back propagation work?"],
  ["5-a-star", "How is A* different from branch and bound?"],
  ["6-identification-trees", "How does an identification tree use disorder to choose a test?"],
  ["7-genetic-algorithms", "What do mutation and crossover do in a genetic algorithm?"],
  ["8-bayes-net", "Why is a Bayes net easier to work with than a full joint probability table?"],
];

const index = getIndex();
const models = answerModels();
if (models.length === 0) throw new Error("Add GEMINI_API_KEY or GROQ_API_KEY to .env.local first.");
mkdirSync("data/demo", { recursive: true });

for (const [slug, question] of QUESTIONS) {
  const file = `data/demo/${slug}.json`;
  if (existsSync(file) && (JSON.parse(readFileSync(file, "utf8")) as SavedAnswer).approved) {
    console.log(`${slug}: approved already, kept`);
    continue;
  }
  const { topScore, ...moments } = await search(index, question, { embed, rerank }, { mode: "full", lecture: null });
  const written = moments.notices.length === 0
    ? await writeAnswer(question, "en", moments.moments, index.lectureById, models) : null;
  if (written?.value.status !== "answered") {
    console.log(`${slug}: SKIPPED (${moments.notices.join(", ") || written?.value.status || "no model answered"})`);
    process.exitCode = 1;
    continue;
  }
  const key = cacheKey({ question, lecture: null, language: "en", mode: "full", indexVersion: index.meta.version });
  const saved: SavedAnswer = {
    slug, question, language: "en", approved: false,
    createdAt: new Date().toISOString(), indexVersion: index.meta.version, moments,
    answer: { ...written.value, model: written.model, cached: true, key },
  };
  writeFileSync(file, `${JSON.stringify(saved, null, 1)}\n`);
  console.log(`\n${slug}: ${question}  (best score ${topScore?.toFixed(3)})`);
  for (const s of written.value.sentences) console.log(`  - ${s.text} [${s.lines.join(", ")}]`);
}
console.log('\nRead each answer and play its citations. Then set "approved": true in the files you accept.');

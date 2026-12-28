import { execSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { z } from "zod";
import { ProviderError } from "../lib/ai/http";
import type { IndexStore } from "../lib/index-store";
import type { RunInfo } from "../lib/results";
import { LANGUAGES } from "../lib/types";

const questionSchema = z.strictObject({
  id: z.string().min(1),
  split: z.enum(["dev", "test"]),
  question: z.string().min(3).max(300),
  answerable: z.boolean(),
  spans: z.array(z.strictObject({ lecture: z.string(), start: z.number().min(0), end: z.number() })),
  source: z.enum(["human", "model"]),
  language: z.enum(LANGUAGES).default("en"),
}).refine((q) => q.answerable === q.spans.length > 0, "Answerable questions need spans, and the others must have none");
export type Question = z.output<typeof questionSchema>;

export function readJsonl<T>(file: string): T[] {
  if (!existsSync(file)) return [];
  return readFileSync(file, "utf8").split("\n").filter((l) => l.trim()).map((l, i) => {
    try {
      return JSON.parse(l) as T;
    } catch {
      throw new Error(`${file}, entry ${i + 1}: not valid JSON`);
    }
  });
}

export function loadQuestions(file: string, index: IndexStore): Question[] {
  const questions = readJsonl<unknown>(file).map((raw, i) => {
    const parsed = questionSchema.safeParse(raw);
    if (!parsed.success) throw new Error(`${file}, entry ${i + 1}: ${parsed.error.issues.map((x) => `${x.path.join(".")} ${x.message}`).join("; ")}`);
    for (const s of parsed.data.spans) {
      const lecture = index.lectureById.get(s.lecture);
      if (!lecture || s.end <= s.start || s.end > lecture.duration + 5) throw new Error(`${file}, ${parsed.data.id}: bad time range in lecture ${s.lecture}`);
    }
    return parsed.data;
  });
  if (questions.length === 0) throw new Error(`${file} has no questions yet. See eval/README.md.`);
  if (new Set(questions.map((q) => q.id)).size !== questions.length) throw new Error(`${file}: question IDs repeat`);
  return questions;
}

export function runInfo(index: IndexStore, models: string[]): RunInfo {
  let commit = process.env.GITHUB_SHA ?? "";
  if (!commit) {
    try {
      commit = execSync("git rev-parse HEAD", { stdio: ["ignore", "pipe", "ignore"] }).toString().trim();
    } catch {
      commit = "uncommitted";
    }
  }
  return { commit, date: new Date().toISOString(), indexVersion: index.meta.version, models };
}

export function save(file: string, data: unknown) {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`);
  console.log(`Wrote ${file}`);
}

export const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** An evaluation must not count a failed call as a bad result, so it retries and then stops. */
export async function retry<T>(run: () => Promise<T>, tries = 4): Promise<T> {
  for (let n = 1; ; n++) {
    try {
      return await run();
    } catch (error) {
      if (n === tries || (error instanceof ProviderError && ["no_key", "refused"].includes(error.kind))) throw error;
      await sleep(1000 * 2 ** n);
    }
  }
}

/** Runs jobs a few at a time and keeps their order. */
export async function pool<T, R>(items: T[], size: number, run: (item: T) => Promise<R>): Promise<R[]> {
  const out = new Array<R>(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(size, items.length) }, async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await run(items[i]);
    }
  }));
  return out;
}

export function option(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : undefined;
}

import "server-only";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { normalise } from "./cache";
import { dataPath } from "./env";
import type { SavedAnswer } from "./types";

/** Only answers a person has read and approved are ever shown. */
export function savedAnswers(): SavedAnswer[] {
  const dir = dataPath("demo");
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((f) => f.endsWith(".json")).sort()
    .map((f) => JSON.parse(readFileSync(dataPath("demo", f), "utf8")) as SavedAnswer)
    .filter((s) => s.approved === true);
}

export function savedFor(question: string): SavedAnswer | undefined {
  const wanted = normalise(question);
  return savedAnswers().find((s) => normalise(s.question) === wanted);
}

import "server-only";
import { existsSync, readFileSync } from "node:fs";
import { dataPath } from "./env";

/** `low` and `high` are the 95% bootstrap interval over questions. */
export type Stat = { value: number; low: number; high: number; n: number };
export type RunInfo = { commit: string; date: string; indexVersion: string; models: string[] };

export const METRICS = {
  hit1: "Hit@1", hit5: "Hit@5", mrr10: "MRR@10", recall1500: "Recall at 1,500 tokens", seek: "Seek error (median)",
} as const;
export type Metric = keyof typeof METRICS;

export type SystemResult = { id: "A" | "B" | "C" | "D"; name: string; metrics: Record<Metric, Stat | null> };
export type Difference = { from: string; to: string; metric: Metric; change: Stat; clear: boolean };
export type RetrievalResults = {
  run: RunInfo;
  questions: { answerable: number; notCovered: number };
  threshold: { value: number; devBalancedAccuracy: number; devQuestions: number } | null;
  systems: SystemResult[];
  differences: Difference[];
  refusal: { notCoveredRefused: Stat | null; answerableRefused: Stat | null } | null;
};
export type AnswerResults = {
  run: RunInfo;
  questions: { answerable: number; notCovered: number };
  notCoveredRefused: Stat | null;
  answerableRefused: Stat | null;
  citation: { support: Stat | null; humanSentences: number; judgeSentences: number; agreement: Stat | null };
};
export type Transcription = Record<string, { wer: number; reference_words: number }>;
export type FailureCase = { question: string; got: string; cause: string };

function read<T>(name: string): T | null {
  const file = dataPath("results", name);
  return existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as T) : null;
}

export const loadResults = () => ({
  retrieval: read<RetrievalResults>("retrieval.json"),
  answers: read<AnswerResults>("answers.json"),
  hindi: read<RetrievalResults>("hindi.json"),
  transcription: read<Transcription>("transcription.json"),
  failures: read<FailureCase[]>("failures.json"),
});

export const percent = (n: number) => `${Math.round(n * 100)}%`;
export function show(metric: Metric, value: number): string {
  if (metric === "seek") return `${Math.round(value)} s`;
  return metric === "mrr10" ? value.toFixed(2) : percent(value);
}

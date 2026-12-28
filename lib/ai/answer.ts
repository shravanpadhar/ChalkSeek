import "server-only";
import { env } from "../env";
import type { Language, Lecture, Moment, MomentLine, QuizQuestion } from "../types";
import { gemini } from "./gemini";
import { groq } from "./groq";
import { ProviderError } from "./http";
import { answerPrompt, quizPrompt, translatePrompt, type Prompt } from "./prompts";
import { checkAnswer, type Answer } from "./validate";

const TIMEOUT_MS = 12_000;

export type Model = { name: string; generate(prompt: Prompt, signal?: AbortSignal): Promise<string> };

/** Best model first. Models without a key are left out. */
export function answerModels(): Model[] {
  const models: Model[] = [];
  if (env.geminiKey) {
    for (const name of new Set([env.geminiModel, env.geminiFallbackModel])) {
      models.push({ name, generate: (p, signal) => gemini(name, p, TIMEOUT_MS, signal) });
    }
  }
  if (env.groqKey) {
    const name = env.groqModel;
    models.push({ name, generate: (p, signal) => groq(name, p, TIMEOUT_MS, signal) });
  }
  return models;
}

/** Translation is easy, so it starts with the smaller model and saves the main one's quota. */
export function translateModels(): Model[] {
  const models = answerModels();
  return models.length > 1 ? [...models.slice(1), models[0]] : models;
}

/**
 * Try each model once. After output of the wrong shape, only one more model is tried.
 * Returns null when nothing worked, or when time ran out.
 */
export async function runChain<T>(
  models: Model[], prompt: Prompt, parse: (raw: unknown) => T, signal?: AbortSignal,
): Promise<{ value: T; model: string } | null> {
  let wrongShapes = 0;
  for (const model of models) {
    if (signal?.aborted) return null;
    let text: string;
    try {
      text = await model.generate(prompt, signal);
    } catch (error) {
      console.warn("model_failed", model.name, error instanceof ProviderError ? error.message : "unknown");
      if (error instanceof ProviderError && error.kind === "shape" && ++wrongShapes === 2) return null;
      continue;
    }
    try {
      return { value: parse(JSON.parse(text)), model: model.name };
    } catch {
      console.warn("model_failed", model.name, "wrong JSON");
      if (++wrongShapes === 2) return null;
    }
  }
  return null;
}

export async function writeAnswer(
  question: string, language: Language, moments: Moment[], lectures: Map<string, Lecture>,
  models: Model[], signal?: AbortSignal,
): Promise<{ value: Answer; model: string } | null> {
  const { prompt, allowed } = answerPrompt(question, language, moments, lectures);
  return runChain(models, prompt, (raw) => checkAnswer(raw, allowed), signal);
}

export async function translate(question: string, models: Model[], signal?: AbortSignal): Promise<string | null> {
  const result = await runChain(models, translatePrompt(question), (raw) => {
    const query = (raw as { query?: unknown } | null)?.query;
    if (typeof query !== "string" || !query.trim()) throw new Error("No query");
    return query.trim().slice(0, 300);
  }, signal);
  return result?.value ?? null;
}

/** Keeps only questions with four different options and a proof line the model was shown. */
export function checkQuiz(raw: unknown, allowed: ReadonlySet<string>): QuizQuestion[] {
  const items = (raw as { questions?: unknown } | null)?.questions;
  if (!Array.isArray(items)) throw new Error("Model output has the wrong shape");
  return (items as Partial<QuizQuestion>[]).flatMap((item) => {
    const question = typeof item?.question === "string" ? item.question.trim() : "";
    const options = Array.isArray(item?.options)
      ? item.options.filter((o) => typeof o === "string").map((o) => o.trim()).filter(Boolean) : [];
    const { correct, line } = item ?? {};
    const valid = question && options.length === 4 && new Set(options).size === 4
      && Number.isInteger(correct) && correct! >= 0 && correct! < 4 && typeof line === "string" && allowed.has(line);
    return valid ? [{ question, options, correct: correct!, line: line! }] : [];
  }).slice(0, 3);
}

export async function writeQuiz(
  lines: MomentLine[], language: Language, lectures: Map<string, Lecture>, models: Model[], signal?: AbortSignal,
): Promise<QuizQuestion[] | null> {
  const { prompt, allowed } = quizPrompt(lines, language, lectures);
  const result = await runChain(models, prompt, (raw) => {
    const questions = checkQuiz(raw, allowed);
    if (questions.length === 0) throw new Error("No usable question");
    return questions;
  }, signal);
  return result?.value ?? null;
}

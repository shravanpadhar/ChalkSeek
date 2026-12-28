import { z } from "zod";
import { LANGUAGES } from "./types";

export const askSchema = z.strictObject({
  question: z.string().trim()
    .min(3, "Your question is too short. Use at least 3 characters.")
    .max(300, "Your question is too long. Use at most 300 characters."),
  lecture: z.string().max(4).nullable().default(null),
  language: z.enum(LANGUAGES).default("en"),
  mode: z.enum(["full", "dense"]).default("full"),
});

export const quizSchema = z.strictObject({
  lines: z.array(z.string().regex(/^\w{2,3}:\d{4}$/)).min(1).max(120),
  language: z.enum(LANGUAGES).default("en"),
});

export const feedbackSchema = z.strictObject({
  key: z.string().regex(/^[0-9a-f]{64}$/),
  helpful: z.boolean(),
  reason: z.enum(["wrong_moment", "wrong_answer", "should_refuse", "other"]).nullable().default(null),
});

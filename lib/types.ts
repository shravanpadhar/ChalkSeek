export const LANGUAGES = ["en", "hi", "hinglish"] as const;
export type Language = (typeof LANGUAGES)[number];
export type Mode = "full" | "dense";

export type Lecture = {
  id: string;
  title: string;
  youtube: string;
  page: string;
  video: string;
  duration: number;
  /** Seconds to add to a transcript time to get the YouTube time. null = not checked yet. */
  youtubeOffset: number | null;
  /** Set to "archive" when the YouTube copy drifts and one offset cannot fix it. */
  player?: "youtube" | "archive";
};

export type LineRow = [id: string, start: number, end: number, text: string];
export type ChunkRow = [id: string, lecture: string, first: number, last: number];
export type IndexMeta = {
  version: string;
  embedding: string;
  dim: number;
  lectures: number;
  lines: number;
  chunks: number;
  sha256: Record<string, string>;
};

export type MomentLine = { id: string; start: number; end: number; text: string };
/** Ranks start at 1. null means the chunk was not returned by that step. */
export type Ranks = { dense: number | null; bm25: number | null; fused: number | null; rerank: number | null };

export type Candidate = {
  chunkId: string;
  lecture: string;
  start: number;
  end: number;
  ranks: Ranks;
  rerankScore: number | null;
  used: boolean;
};
export type Moment = Omit<Candidate, "used"> & { lines: MomentLine[] };

export type Timings = { translateMs: number; embedMs: number; searchMs: number; rerankMs: number };
export type Notice = "embed_failed" | "rerank_failed";

export type MomentsEvent = {
  moments: Moment[];
  candidates: Candidate[];
  timings: Timings;
  notices: Notice[];
  /** The English search query, when the question was translated. */
  searchedAs?: string;
};

export type Sentence = { text: string; lines: string[] };
export type AnswerStatus = "answered" | "not_covered" | "moments_only";
export type AnswerEvent = {
  status: AnswerStatus;
  sentences: Sentence[];
  model: string | null;
  cached: boolean;
  /** Sentences dropped because they had no valid line ID. */
  removed: number;
  key: string;
};

export type SavedAnswer = {
  slug: string;
  question: string;
  language: Language;
  approved: boolean;
  createdAt: string;
  indexVersion: string;
  moments: MomentsEvent;
  answer: AnswerEvent;
};

export type QuizQuestion = { question: string; options: string[]; correct: number; line: string };

export type ErrorCode =
  | "BAD_INPUT"
  | "RATE_LIMITED"
  | "INDEX_ERROR"
  | "SEARCH_DOWN"
  | "TRANSLATION_DOWN"
  | "QUIZ_DOWN"
  | "FEEDBACK_DOWN";
export type ApiError = { error: { code: ErrorCode; message: string; retryAfter?: number } };

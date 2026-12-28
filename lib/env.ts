import "server-only";
import path from "node:path";

const read = (name: string) => process.env[name]?.trim() || null;

function number(name: string): number | null {
  const raw = read(name);
  const value = raw === null ? NaN : Number(raw);
  return Number.isFinite(value) ? value : null;
}

/** Read at call time, so tests and scripts can change variables. */
export const env = {
  get cloudflareAccount() { return read("CLOUDFLARE_ACCOUNT_ID"); },
  get cloudflareToken() { return read("CLOUDFLARE_API_TOKEN"); },
  get geminiKey() { return read("GEMINI_API_KEY"); },
  get groqKey() { return read("GROQ_API_KEY"); },
  get databaseUrl() { return read("DATABASE_URL"); },
  get rateSalt() { return read("RATE_SALT"); },
  get geminiModel() { return read("GEMINI_MODEL") ?? "gemini-3.8-flash"; },
  get geminiFallbackModel() { return read("GEMINI_FALLBACK_MODEL") ?? "gemini-3.5-flash-lite"; },
  get groqModel() { return read("GROQ_MODEL") ?? "openai/gpt-oss-120b"; },
  get dailyAnswerCap() { return number("DAILY_ANSWER_CAP") ?? 150; },
  get rerankMinScore() { return number("RERANK_MIN_SCORE"); },
};

/** Made-up test data can replace data/ locally and in CI, but never on Vercel. */
export const usingTestData = () => Boolean(process.env.CHALKSEEK_DATA_DIR) && !process.env.VERCEL;

export function dataPath(...parts: string[]): string {
  if (usingTestData()) {
    return path.resolve(/* turbopackIgnore: true */ process.env.CHALKSEEK_DATA_DIR!, ...parts);
  }
  return path.join(process.cwd(), "data", ...parts);
}

/** Pure scoring functions. No network, no files. */
export type Span = { lecture: string; start: number; end: number };
export type Result = Span & { tokens: number };
export type Stat = { value: number; low: number; high: number; n: number };

export const TOKEN_BUDGET = 1500;
export const estimateTokens = (text: string) => Math.ceil(text.length / 4);

export const isCorrect = (r: Span, spans: Span[]) =>
  spans.some((s) => s.lecture === r.lecture && Math.min(s.end, r.end) > Math.max(s.start, r.start));

/** Rank of the first correct result, starting at 1. 0 means none. */
export const firstCorrect = (results: Span[], spans: Span[]) => results.findIndex((r) => isCorrect(r, spans)) + 1;

export type QuestionScore = { hit1: number; hit5: number; mrr10: number; recall1500: number; seek: number | null };

export function scoreQuestion(results: Result[], spans: Span[]): QuestionScore {
  const rank = firstCorrect(results, spans);
  let tokens = 0;
  const affordable = results.filter((r) => (tokens += r.tokens) <= TOKEN_BUDGET);
  const top = results[0];
  const starts = top ? spans.filter((s) => s.lecture === top.lecture).map((s) => Math.abs(top.start - s.start)) : [];
  return {
    hit1: Number(rank === 1),
    hit5: Number(rank > 0 && rank <= 5),
    mrr10: rank > 0 && rank <= 10 ? 1 / rank : 0,
    recall1500: Number(firstCorrect(affordable, spans) > 0),
    seek: starts.length > 0 ? Math.min(...starts) : null,
  };
}

export const mean = (v: number[]) => v.reduce((a, n) => a + n, 0) / v.length;
export function median(v: number[]): number {
  const s = [...v].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/** Small seeded generator (mulberry32), so a rerun gives the same intervals. */
function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 95% bootstrap interval. Each item is one question, so items stay independent. */
export function bootstrap<T>(items: T[], measure: (sample: T[]) => number, rounds = 2000, seed = 6034): Stat | null {
  if (items.length === 0) return null;
  const next = random(seed);
  const values = Array.from({ length: rounds }, () =>
    measure(items.map(() => items[Math.floor(next() * items.length)]))).filter(Number.isFinite).sort((a, b) => a - b);
  const at = (p: number) => values[Math.min(values.length - 1, Math.floor(p * values.length))];
  return { value: measure(items), low: at(0.025), high: at(0.975), n: items.length };
}

/** Change from a to b on the same questions. `clear` is false when the interval includes zero. */
export function compare(a: number[], b: number[]): { change: Stat; clear: boolean } | null {
  const change = bootstrap(b.map((v, i) => v - a[i]), mean);
  return change && { change, clear: change.low > 0 || change.high < 0 };
}

/** Questions scoring below the threshold are refused. Picks the best balanced accuracy. */
export function bestThreshold(answerable: number[], notCovered: number[]): { value: number; balancedAccuracy: number } | null {
  if (answerable.length === 0 || notCovered.length === 0) return null;
  const scores = [...new Set([...answerable, ...notCovered])].sort((a, b) => a - b);
  const cuts = [scores[0], ...scores.slice(1).map((s, i) => (s + scores[i]) / 2)];
  let best = { value: cuts[0], balancedAccuracy: 0 };
  for (const value of cuts) {
    const kept = answerable.filter((s) => s >= value).length / answerable.length;
    const refused = notCovered.filter((s) => s < value).length / notCovered.length;
    const balancedAccuracy = (kept + refused) / 2;
    if (balancedAccuracy > best.balancedAccuracy) best = { value, balancedAccuracy };
  }
  return best;
}

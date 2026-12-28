import { describe, expect, it } from "vitest";
import { bestThreshold, bootstrap, compare, mean, median, scoreQuestion } from "../eval/score";

const r = (lecture: string, start: number, end: number, tokens = 100) => ({ lecture, start, end, tokens });
const spans = [{ lecture: "17", start: 100, end: 150 }, { lecture: "17", start: 400, end: 420 }];

describe("scoring a question by hand", () => {
  it("finds the first correct result", () => {
    // Result 1 is the right lecture at the wrong time. Result 2 is the wrong lecture. Result 3 is correct.
    expect(scoreQuestion([r("17", 380, 400), r("16", 100, 150), r("17", 140, 200)], spans))
      .toEqual({ hit1: 0, hit5: 1, mrr10: 1 / 3, recall1500: 1, seek: 20 });
  });
  it("does not count ranges that only touch", () => {
    expect(scoreQuestion([r("17", 150, 200)], spans).hit1).toBe(0);
  });
  it("counts only text that fits in 1,500 tokens", () => {
    expect(scoreQuestion([r("01", 0, 1, 1400), r("17", 100, 150, 101)], spans)).toMatchObject({ hit5: 1, recall1500: 0 });
    expect(scoreQuestion([r("01", 0, 1, 1400), r("17", 100, 150, 100)], spans).recall1500).toBe(1);
  });
  it("ignores correct results after rank 10 in MRR", () => {
    const wrong = Array.from({ length: 10 }, () => r("01", 0, 1));
    expect(scoreQuestion([...wrong, r("17", 100, 150)], spans).mrr10).toBe(0);
  });
  it("has no seek error in the wrong lecture or without results", () => {
    expect(scoreQuestion([r("01", 0, 1)], spans).seek).toBeNull();
    expect(scoreQuestion([], spans)).toEqual({ hit1: 0, hit5: 0, mrr10: 0, recall1500: 0, seek: null });
  });
});

describe("statistics", () => {
  it("gives repeatable intervals around the value", () => {
    const v = Array.from({ length: 80 }, (_, i) => Number(i < 60));
    const s = bootstrap(v, mean)!;
    expect(s).toEqual(bootstrap(v, mean));
    expect(s.value).toBe(0.75);
    // The normal approximation gives 0.75 plus or minus 0.095.
    expect(s.low).toBeGreaterThan(0.62);
    expect(s.low).toBeLessThan(0.69);
    expect(s.high).toBeGreaterThan(0.81);
    expect(s.high).toBeLessThan(0.87);
    expect(bootstrap([], mean)).toBeNull();
  });
  it("calls a difference clear only when zero is outside the interval", () => {
    const zeros = new Array<number>(40).fill(0);
    expect(compare(zeros, zeros.map(() => 1))!.clear).toBe(true);
    expect(compare(zeros, zeros.map((_, i) => (i % 2 ? 1 : -1)))!.clear).toBe(false);
  });
  it("finds the best threshold", () => {
    expect(bestThreshold([0.6, 0.8, 0.9], [0.1, 0.4])).toEqual({ value: 0.5, balancedAccuracy: 1 });
    expect(bestThreshold([0.3, 0.8, 0.9], [0.1, 0.4])!.balancedAccuracy).toBeCloseTo(5 / 6);
    expect(bestThreshold([1], [])).toBeNull();
  });
  it("takes the median", () => expect([median([3, 1, 2]), median([4, 1, 2, 3])]).toEqual([2, 2.5]));
});

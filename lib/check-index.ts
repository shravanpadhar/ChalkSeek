import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import type { ChunkRow, IndexMeta, Lecture, LineRow } from "./types";

/** Word times from Whisper can overlap a little where two segments meet. */
const ORDER_SLACK = 1;

/** Returns every problem found. An empty list means the index is good. */
export function checkIndex(dir: string, expect = { lectures: 23, dim: 1024 }): string[] {
  const problems: string[] = [];
  const load = (name: string): Buffer | null => {
    try {
      return readFileSync(path.join(dir, name));
    } catch {
      problems.push(`${name} is missing`);
      return null;
    }
  };
  const files = Object.fromEntries(
    ["meta.json", "lectures.json", "lines.json", "chunks.json", "vectors.i8.bin"].map((n) => [n, load(n)]),
  );
  if (problems.length > 0) return problems;
  const json = <T>(name: string) => JSON.parse(files[name]!.toString("utf8")) as T;

  let meta: IndexMeta, lectures: Lecture[], lines: LineRow[], chunks: ChunkRow[];
  try {
    [meta, lectures, lines, chunks] = [json("meta.json"), json("lectures.json"), json("lines.json"), json("chunks.json")];
  } catch {
    return ["A JSON file is damaged"];
  }
  const check = (ok: boolean, problem: string) => { if (!ok) problems.push(problem); };

  // lectures.json is left out because youtubeOffset is filled in by hand after the build.
  for (const name of ["lines.json", "chunks.json", "vectors.i8.bin"]) {
    const sum = createHash("sha256").update(files[name]!).digest("hex");
    check(meta.sha256?.[name] === sum, `${name} does not match its checksum`);
  }
  check(lectures.length === expect.lectures, `Expected ${expect.lectures} lectures, found ${lectures.length}`);
  check(meta.lectures === lectures.length && meta.lines === lines.length && meta.chunks === chunks.length, "Counts in meta.json are wrong");
  check(meta.dim === expect.dim, `Expected vectors of ${expect.dim} numbers, found ${meta.dim}`);
  check(files["vectors.i8.bin"]!.length === chunks.length * meta.dim, "vectors.i8.bin has the wrong size");
  check(new Set(lectures.map((l) => l.id)).size === lectures.length, "Lecture IDs repeat");
  check(new Set(lines.map((l) => l[0])).size === lines.length, "Line IDs repeat");
  check(new Set(chunks.map((c) => c[0])).size === chunks.length, "Chunk IDs repeat");

  const known = new Set(lectures.map((l) => l.id));
  for (const l of lectures) {
    check(/^[\w-]{11}$/.test(l.youtube), `Lecture ${l.id}: bad YouTube ID`);
    check(l.duration > 0, `Lecture ${l.id}: bad duration`);
    check(typeof l.youtubeOffset === "number" && Number.isFinite(l.youtubeOffset), `Lecture ${l.id}: youtubeOffset is not a number yet`);
  }
  lines.forEach((line, i) => {
    const lecture = line[0].split(":")[0];
    const before = lines[i - 1];
    check(known.has(lecture), `Line ${line[0]}: unknown lecture`);
    check(line[2] >= line[1] && line[3].length > 0, `Line ${line[0]}: bad time or empty text`);
    if (before?.[0].split(":")[0] === lecture) check(line[1] >= before[1] - ORDER_SLACK, `Line ${line[0]}: out of order`);
  });
  for (const [id, lecture, first, last] of chunks) {
    const inside = first <= last && [first, last].every((n) => lines[n]?.[0].startsWith(`${lecture}:`));
    check(inside, `Chunk ${id}: points outside its lecture`);
  }
  return problems;
}

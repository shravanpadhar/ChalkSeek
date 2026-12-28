import "server-only";
import { existsSync, readFileSync } from "node:fs";
import { dataPath } from "./env";
import { Bm25 } from "./retrieval/core";
import type { ChunkRow, IndexMeta, Lecture, LineRow } from "./types";

export type IndexStore = {
  meta: IndexMeta;
  lectures: Lecture[];
  lectureById: Map<string, Lecture>;
  lines: LineRow[];
  lineById: Map<string, LineRow>;
  chunks: ChunkRow[];
  /** Title plus transcript, the same text the notebook embedded. */
  texts: string[];
  vectors: Int8Array;
  bm25: Bm25;
};

export class IndexError extends Error {}

export function buildStore(
  meta: IndexMeta, lectures: Lecture[], lines: LineRow[], chunks: ChunkRow[], vectors: Int8Array,
): IndexStore {
  if (vectors.length !== chunks.length * meta.dim) throw new IndexError("Vector file does not match the chunk list");
  const lectureById = new Map(lectures.map((l) => [l.id, l]));
  const texts = chunks.map(([id, lecture, first, last]) => {
    const title = lectureById.get(lecture)?.title;
    if (title === undefined || !lines[first] || !lines[last]) throw new IndexError(`Chunk ${id} points to missing data`);
    return `${title}\n${lines.slice(first, last + 1).map((l) => l[3]).join(" ")}`;
  });
  return {
    meta, lectures, lectureById, lines, chunks, texts, vectors,
    lineById: new Map(lines.map((l) => [l[0], l])),
    bm25: new Bm25(texts),
  };
}

export function readStore(): IndexStore {
  const json = (name: string) => JSON.parse(readFileSync(dataPath("index", name), "utf8"));
  const bytes = readFileSync(dataPath("index", "vectors.i8.bin"));
  return buildStore(
    json("meta.json"), json("lectures.json"), json("lines.json"), json("chunks.json"),
    new Int8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength),
  );
}

let store: IndexStore | undefined;

/** Loads the files once per server instance. */
export function getIndex(): IndexStore {
  if (store) return store;
  try {
    return (store = readStore());
  } catch (cause) {
    throw new IndexError("Index files are missing or damaged", { cause });
  }
}

/** For pages: null before the index has been built. A damaged index still throws. */
export function findIndex(): IndexStore | null {
  return existsSync(dataPath("index", "meta.json")) ? getIndex() : null;
}

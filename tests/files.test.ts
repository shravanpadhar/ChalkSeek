import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { readEvents } from "@/lib/api-client";
import { checkIndex } from "@/lib/check-index";
import { savedAnswers } from "@/lib/demo";
import { toMarkdown } from "@/lib/notes";
import { clock, playsOnYouTube, spokenTime, youtubeSeconds } from "@/lib/time";
import type { Lecture } from "@/lib/types";
import { FIXTURE_DIR, fixtureParts } from "./fixtures/make";

const expected = { lectures: 23, dim: 1024 };

describe("check:index", () => {
  let dir: string;
  beforeEach(() => {
    dir = mkdtempSync(path.join(tmpdir(), "chalkseek-"));
    cpSync(path.join(FIXTURE_DIR, "index"), dir, { recursive: true });
    edit((l) => ({ ...l, youtubeOffset: 0 }));
  });
  afterEach(() => rmSync(dir, { recursive: true, force: true }));
  const edit = (change: (l: Lecture) => Lecture) => {
    const file = path.join(dir, "lectures.json");
    writeFileSync(file, JSON.stringify((JSON.parse(readFileSync(file, "utf8")) as Lecture[]).map(change)));
  };

  it("accepts a good index, even after lectures.json was edited", () => expect(checkIndex(dir, expected)).toEqual([]));
  it("wants every offset to be a number", () => {
    edit((l) => (l.id === "05" ? { ...l, youtubeOffset: null } : l));
    expect(checkIndex(dir, expected)).toEqual(["Lecture 05: youtubeOffset is not a number yet"]);
  });
  it("notices a damaged vector file", () => {
    const file = path.join(dir, "vectors.i8.bin");
    writeFileSync(file, readFileSync(file).subarray(1));
    expect(checkIndex(dir, expected)).toEqual(["vectors.i8.bin does not match its checksum", "vectors.i8.bin has the wrong size"]);
  });
  it("names missing files", () => {
    rmSync(path.join(dir, "lines.json"));
    expect(checkIndex(dir, expected)).toEqual(["lines.json is missing"]);
  });
});

it("shows approved saved answers only", () => expect(savedAnswers().map((s) => s.slug)).toEqual(["1-alpha-beta"]));

describe("time", () => {
  const lecture = fixtureParts().lectures[0];
  it("formats times", () => {
    expect([clock(724.9), clock(5), clock(3661)]).toEqual(["12:04", "0:05", "1:01:01"]);
    expect([spokenTime(724), spokenTime(61), spokenTime(5)]).toEqual(["12 minutes 4 seconds", "1 minute 1 second", "5 seconds"]);
  });
  it("uses YouTube only after its timing was checked", () => {
    expect(playsOnYouTube(lecture)).toBe(true);
    expect(playsOnYouTube({ ...lecture, youtubeOffset: null })).toBe(false);
    expect(playsOnYouTube({ ...lecture, player: "archive" })).toBe(false);
    expect([youtubeSeconds(lecture, 10), youtubeSeconds({ ...lecture, youtubeOffset: -20 }, 10)]).toEqual([12, 0]);
  });
  it("exports notes with a link to the moment", () => {
    const md = toMarkdown([{ id: "x", lecture: "01", seconds: 65, quote: "Quote", text: "Mine" }], [lecture]);
    expect(md).toContain(`## [Lecture 1: ${lecture.title}, 1:05](${lecture.video}#t=65)\n\n> Quote\n\nMine`);
  });
});

it("reads events that arrive in pieces", async () => {
  const bytes = new TextEncoder().encode('event: a\ndata: {"t":"é"}\n\nevent: b\ndata: 2\n\n');
  const seen: unknown[] = [];
  const stream = new ReadableStream<Uint8Array>({ start(c) { for (const b of bytes) c.enqueue(Uint8Array.of(b)); c.close(); } });
  await readEvents(stream, (name, data) => seen.push([name, data]));
  expect(seen).toEqual([["a", { t: "é" }], ["b", 2]]);
});

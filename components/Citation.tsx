"use client";
import { clock, lectureLabel, lectureNumber, spokenTime } from "@/lib/time";

export type Play = (lecture: string, seconds: number) => void;

export default function Citation({ lecture, seconds, play }: { lecture: string; seconds: number; play: Play }) {
  return (
    <button type="button" className="chip" onClick={() => play(lecture, seconds)}
      aria-label={`Play lecture ${lectureNumber(lecture)} from ${spokenTime(seconds)}`}>
      <span aria-hidden="true" className="text-[0.65em]">▶</span>
      {lectureLabel(lecture)} {clock(seconds)}
    </button>
  );
}

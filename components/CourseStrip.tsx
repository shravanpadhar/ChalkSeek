"use client";
import type { Lecture, Moment } from "@/lib/types";
import { clock, lectureNumber, spokenTime } from "@/lib/time";
import type { Play } from "./Citation";

/** Pixels between two marks. Six marks, the most there can be, still fit in the bar. */
const STEP = 17;

export default function CourseStrip({ lectures, moments, play }: { lectures: Lecture[]; moments: Moment[]; play: Play }) {
  const matches = moments.map((m, i) => ({ ...m, rank: i + 1 }));
  const inLecture = (id: string) => matches.filter((m) => m.lecture === id);
  const label = (m: (typeof matches)[number]) =>
    `Lecture ${lectureNumber(m.lecture)}, ${spokenTime(m.start)}, result ${m.rank}`;

  return (
    <section aria-label="Where the matches are in the course">
      <ol className="hidden gap-[3px] sm:flex">
        {lectures.map((lecture) => {
          const own = inLecture(lecture.id);
          return (
            <li key={lecture.id} className="min-w-0" style={{ flex: `${lecture.duration} 1 0` }} title={`Lecture ${lectureNumber(lecture.id)}: ${lecture.title}`}>
              <div className={`relative h-24 border ${own.length ? "border-board bg-surface" : "border-line bg-line/40"}`}>
                {/* Marks in one lecture are often seconds apart, so their numbers step down the bar. */}
                {own.map((m, i) => (
                  <button key={m.chunkId} type="button" aria-label={label(m)} title={label(m)} onClick={() => play(m.lecture, m.start)}
                    className="absolute flex w-6 -translate-x-1/2 flex-col items-center"
                    style={{ top: i * STEP - 6, height: i === own.length - 1 ? `calc(100% - ${i * STEP - 6}px)` : STEP, left: `${Math.min(100, (m.start / lecture.duration) * 100)}%` }}>
                    <span className="rounded-sm border border-ink bg-chalk px-1 font-mono text-xs leading-4 text-ink">{m.rank}</span>
                    <span className="w-[5px] flex-1 border-x border-ink bg-chalk" />
                  </button>
                ))}
              </div>
              <span aria-hidden="true" className={`block text-center font-mono text-xs ${own.length ? "text-ink" : "text-muted"}`}>
                {lectureNumber(lecture.id)}
              </span>
            </li>
          );
        })}
      </ol>
      {matches.length > 0 && (
        <ol className="max-h-64 space-y-2 overflow-y-auto sm:hidden">
          {lectures.filter((l) => inLecture(l.id).length > 0).map((lecture) => (
            <li key={lecture.id} className="panel px-3 py-2">
              <p className="text-base font-semibold">Lecture {lectureNumber(lecture.id)}: {lecture.title}</p>
              <div className="mt-1 flex flex-wrap gap-2">
                {inLecture(lecture.id).map((m) => (
                  <button key={m.chunkId} type="button" aria-label={label(m)} onClick={() => play(m.lecture, m.start)} className="chip min-h-11">
                    <span className="rounded-sm border border-ink bg-chalk px-1 text-xs leading-4 text-ink">{m.rank}</span>{clock(m.start)}
                  </button>
                ))}
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

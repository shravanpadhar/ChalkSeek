"use client";
import { useDeferredValue, useState } from "react";
import { clock, spokenTime } from "@/lib/time";
import type { Lecture, LineRow } from "@/lib/types";
import Highlight from "./Highlight";
import Notes from "./Notes";
import Player, { usePlayer } from "./Player";

/** All lectures are passed in because saved notes can point to any of them. */
export default function TranscriptReader({ lecture, lectures, lines }: { lecture: Lecture; lectures: Lecture[]; lines: LineRow[] }) {
  const [target, play] = usePlayer();
  const [typed, setTyped] = useState("");
  const query = useDeferredValue(typed.trim());
  const needle = query.toLowerCase();
  const shown = needle ? lines.filter((l) => l[3].toLowerCase().includes(needle)) : lines;
  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className={`self-start lg:sticky lg:top-4 lg:order-last lg:col-span-5 ${target ? "max-lg:sticky max-lg:top-0 max-lg:z-20 max-sm:-mx-4" : "max-lg:hidden"}`}>
        <Player lectures={lectures} target={target} />
      </div>
      <div className="min-w-0 space-y-4 lg:col-span-7">
        <div>
          <label htmlFor="find" className="font-semibold">Search in this lecture</label>
          <input id="find" type="search" className="field mt-1" value={typed} onChange={(e) => setTyped(e.target.value)} />
          <p role="status" className="mt-1 text-base text-muted">
            {needle ? `${shown.length} of ${lines.length} lines match.` : "Choose a line to play it."}
          </p>
        </div>
        <ol className="max-w-[calc(68ch+5rem)]">
          {shown.map(([id, start, , text]) => {
            const active = target?.lecture === lecture.id && target.seconds === start;
            return (
              <li key={id} id={id} className="scroll-mt-4">
                <button type="button" onClick={() => play(lecture.id, start)} aria-current={active ? "true" : undefined}
                  className={`flex w-full gap-3 rounded-sm border-l-4 px-2 py-1.5 text-left hover:bg-surface ${active ? "border-board bg-surface" : "border-transparent"}`}>
                  <span className="w-14 shrink-0 pt-px font-mono text-base text-board">
                    <span aria-hidden="true">{clock(start)}</span><span className="sr-only">{spokenTime(start)}</span>
                  </span>
                  <span className="min-w-0 break-words"><Highlight text={text} query={query} /></span>
                </button>
              </li>
            );
          })}
        </ol>
        <Notes lectures={lectures} play={play} />
      </div>
    </div>
  );
}

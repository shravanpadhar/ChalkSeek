"use client";
import Link from "next/link";
import { addNote, useNotes } from "@/lib/notes";
import { clock, lectureNumber } from "@/lib/time";
import type { Lecture, Moment } from "@/lib/types";
import Citation, { type Play } from "./Citation";
import Highlight from "./Highlight";

type Props = { moment: Moment; rank: number; lecture?: Lecture; query: string; play: Play };

export default function MomentCard({ moment, rank, lecture, query, play }: Props) {
  const noted = useNotes().some((n) => n.id === `${moment.lecture}@${moment.start}`);
  const name = `lecture ${lectureNumber(moment.lecture)} at ${clock(moment.start)}`;
  return (
    <li className="panel p-4 sm:p-5">
      <h3 className="flex gap-2">
        <span className="h-fit rounded-sm border border-ink bg-chalk px-1.5 font-mono text-sm font-normal leading-6"><span className="sr-only">Result </span>{rank}</span>
        <span>Lecture {lectureNumber(moment.lecture)}: {lecture?.title}</span>
      </h3>
      <p className="mt-1 font-mono text-base text-muted">{clock(moment.start)} to {clock(moment.end)}</p>
      <p className="mt-2 max-w-[68ch]">
        {moment.lines.map((line) => <span key={line.id}><Highlight text={line.text} query={query} />{" "}</span>)}
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Citation lecture={moment.lecture} seconds={moment.start} play={play} />
        <button type="button" className="chip" aria-label={noted ? `Saved ${name} to notes` : `Save ${name} to notes`}
          onClick={() => addNote({ lecture: moment.lecture, seconds: moment.start, quote: moment.lines.map((l) => l.text).join(" ") })}>
          {noted ? "Saved to notes" : "Save to notes"}
        </button>
        <Link className="chip" href={`/lectures/${moment.lecture}#${moment.lines[0].id}`} aria-label={`Open ${name} in the transcript`}>Transcript</Link>
      </div>
    </li>
  );
}

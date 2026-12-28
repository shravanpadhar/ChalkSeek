"use client";
import Link from "next/link";
import { useState } from "react";
import { clock, lectureNumber } from "@/lib/time";
import type { Lecture } from "@/lib/types";

export default function LectureList({ lectures }: { lectures: Lecture[] }) {
  const [query, setQuery] = useState("");
  const needle = query.trim().toLowerCase();
  const shown = lectures.filter((l) => `${lectureNumber(l.id)} ${l.title}`.toLowerCase().includes(needle));
  return (
    <div className="space-y-4">
      <div className="max-w-md">
        <label htmlFor="find-lecture" className="font-semibold">Find a lecture by title</label>
        <input id="find-lecture" type="search" className="field mt-1" value={query} onChange={(e) => setQuery(e.target.value)} />
        <p role="status" className="mt-1 text-base text-muted">{shown.length} of {lectures.length} lectures</p>
      </div>
      <ol className="panel divide-y divide-line">
        {shown.map((l) => (
          <li key={l.id}>
            <Link href={`/lectures/${l.id}`} className="flex min-h-12 items-center gap-4 px-4 py-2 hover:bg-page">
              <span className="w-10 shrink-0 font-mono text-muted">{lectureNumber(l.id)}</span>
              <span className="min-w-0 flex-1 text-board">{l.title}</span>
              <span className="font-mono text-base text-muted">{clock(l.duration)}</span>
            </Link>
          </li>
        ))}
      </ol>
    </div>
  );
}

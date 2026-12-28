"use client";
import { editNote, removeNote, toMarkdown, useNotes, useNotesBlocked } from "@/lib/notes";
import { clock, lectureNumber } from "@/lib/time";
import type { Lecture } from "@/lib/types";
import Citation, { type Play } from "./Citation";

export default function Notes({ lectures, play }: { lectures: Lecture[]; play: Play }) {
  const notes = useNotes();
  const blocked = useNotesBlocked();
  if (notes.length === 0) return null;

  function download() {
    const url = URL.createObjectURL(new Blob([toMarkdown(notes, lectures)], { type: "text/markdown" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: "chalkseek-notes.md" });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <section aria-labelledby="notes-heading" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="notes-heading">Your notes</h2>
        <button type="button" className="btn-quiet" onClick={download}>Download as Markdown</button>
      </div>
      <p className="text-base text-muted">
        {blocked ? "This browser is blocking storage, so notes last only until you close the tab." : "Saved in this browser only."}
      </p>
      <ul className="space-y-3">
        {notes.map((n) => {
          const place = `lecture ${lectureNumber(n.lecture)} at ${clock(n.seconds)}`;
          return (
            <li key={n.id} className="panel space-y-2 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Citation lecture={n.lecture} seconds={n.seconds} play={play} />
                <button type="button" className="link min-h-11 px-2 text-base" onClick={() => removeNote(n.id)} aria-label={`Delete the note on ${place}`}>Delete</button>
              </div>
              <p className="text-base text-muted">{n.quote}</p>
              <textarea className="field block" rows={2} value={n.text} aria-label={`Your note on ${place}`} placeholder="Add a note"
                onChange={(e) => editNote(n.id, e.target.value)} />
            </li>
          );
        })}
      </ul>
    </section>
  );
}

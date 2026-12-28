import { useSyncExternalStore } from "react";
import type { Lecture } from "./types";
import { archiveLink, clock, lectureNumber } from "./time";

export type Note = { id: string; lecture: string; seconds: number; quote: string; text: string };

const KEY = "chalkseek:notes";
const EMPTY: Note[] = [];
const listeners = new Set<() => void>();
let notes: Note[] | null = null;
let blocked = false;

function load(): Note[] {
  if (notes) return notes;
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    notes = Array.isArray(stored) ? (stored as Note[]) : [];
  } catch {
    blocked = true;
    notes = [];
  }
  return notes;
}

function save(next: Note[]) {
  notes = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
    blocked = false;
  } catch {
    blocked = true; // notes stay in memory until the tab closes
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  const onStorage = (e: StorageEvent) => {
    if (e.key !== KEY) return;
    notes = null;
    listener();
  };
  listeners.add(listener);
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export const useNotes = () => useSyncExternalStore(subscribe, load, () => EMPTY);
export const useNotesBlocked = () => useSyncExternalStore(subscribe, () => blocked, () => false);

export function addNote(note: Omit<Note, "id" | "text">) {
  const id = `${note.lecture}@${note.seconds}`;
  if (!load().some((n) => n.id === id)) save([...load(), { ...note, id, text: "" }]);
}
export const editNote = (id: string, text: string) => save(load().map((n) => (n.id === id ? { ...n, text } : n)));
export const removeNote = (id: string) => save(load().filter((n) => n.id !== id));

export function toMarkdown(list: Note[], lectures: Lecture[]): string {
  const blocks = list.map((n) => {
    const lecture = lectures.find((l) => l.id === n.lecture);
    const name = `Lecture ${lectureNumber(n.lecture)}${lecture ? `: ${lecture.title}` : ""}, ${clock(n.seconds)}`;
    const heading = lecture ? `## [${name}](${archiveLink(lecture, n.seconds)})` : `## ${name}`;
    return [heading, `> ${n.quote}`, n.text.trim()].filter(Boolean).join("\n\n");
  });
  return `# ChalkSeek notes\n\n${blocks.join("\n\n")}\n\n---\n\nQuotes: MIT OpenCourseWare 6.034, Fall 2010, Prof. Patrick Winston. CC BY-NC-SA 4.0. Transcribed by machine.\n`;
}

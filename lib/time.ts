import type { Lecture } from "./types";

export function clock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rest = String(s % 60).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${rest}` : `${m}:${rest}`;
}

export function spokenTime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  const unit = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
  return m > 0 ? `${unit(m, "minute")} ${unit(s % 60, "second")}` : unit(s, "second");
}

export const lectureLabel = (id: string) => `L${id.replace(/^0/, "")}`;
export const lectureNumber = (id: string) => id.replace(/^0/, "");
export const lectureOf = (lineId: string) => lineId.split(":")[0];

/** Transcript times come from the archive.org file, so that copy never needs an offset. */
export const archiveLink = (lecture: Lecture, seconds: number) =>
  `${lecture.video}#t=${Math.max(0, Math.floor(seconds))}`;

/** Until the YouTube timing has been checked, play the copy whose times are known to be right. */
export const playsOnYouTube = (lecture: Lecture) =>
  lecture.player !== "archive" && typeof lecture.youtubeOffset === "number";

export const youtubeSeconds = (lecture: Lecture, seconds: number) =>
  Math.max(0, seconds + (lecture.youtubeOffset ?? 0));

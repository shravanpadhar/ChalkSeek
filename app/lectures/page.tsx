import type { Metadata } from "next";
import LectureList from "@/components/LectureList";
import { IndexMissing } from "@/components/StatusMessage";
import { findIndex } from "@/lib/index-store";

export const metadata: Metadata = { title: "Lectures" };

export default function LecturesPage() {
  const index = findIndex();
  return (
    <div className="space-y-6">
      <h1>Lectures</h1>
      <p className="max-w-[68ch] text-muted">MIT 6.034 Artificial Intelligence, Fall 2010. Open a lecture to read it, search in it, or play it from any line. There is no recording of lecture 20.</p>
      {index ? <LectureList lectures={index.lectures} /> : <IndexMissing />}
    </div>
  );
}

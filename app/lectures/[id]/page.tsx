import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import TranscriptReader from "@/components/TranscriptReader";
import { findIndex } from "@/lib/index-store";
import { clock, lectureNumber, lectureOf } from "@/lib/time";

export const dynamicParams = false;
export const generateStaticParams = () => (findIndex()?.lectures ?? []).map(({ id }) => ({ id }));

export async function generateMetadata({ params }: PageProps<"/lectures/[id]">): Promise<Metadata> {
  const { id } = await params;
  const lecture = findIndex()?.lectureById.get(id);
  return { title: lecture ? `Lecture ${lectureNumber(id)}: ${lecture.title}` : "Lecture" };
}

export default async function LecturePage({ params }: PageProps<"/lectures/[id]">) {
  const { id } = await params;
  const index = findIndex();
  const lecture = index?.lectureById.get(id);
  if (!index || !lecture) notFound();
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <p><Link href="/lectures" className="link">All lectures</Link></p>
        <h1>Lecture {lectureNumber(id)}: {lecture.title}</h1>
        <p className="text-muted">{clock(lecture.duration)}. Transcribed by machine, so expect small errors. <a href={lecture.page} className="link">Lecture page on MIT OCW</a></p>
      </div>
      <TranscriptReader lecture={lecture} lectures={index.lectures} lines={index.lines.filter((l) => lectureOf(l[0]) === id)} />
    </div>
  );
}

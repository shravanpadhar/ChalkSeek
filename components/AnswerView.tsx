"use client";
import type { AnswerEvent, Language, Lecture, MomentsEvent } from "@/lib/types";
import AnswerPanel from "./AnswerPanel";
import CourseStrip from "./CourseStrip";
import MomentCard from "./MomentCard";
import Notes from "./Notes";
import Player, { usePlayer } from "./Player";
import Quiz from "./Quiz";
import RetrievalXray from "./RetrievalXray";

type Props = {
  lectures: Lecture[];
  question: string;
  language: Language;
  moments: MomentsEvent | null;
  answer: AnswerEvent | null;
  totalMs?: number | null;
  /** The home page example leaves out the tools that belong to a real question. */
  compact?: boolean;
  /** Shown where the answer will appear. */
  children?: React.ReactNode;
};

export default function AnswerView({ lectures, question, language, moments, answer, totalMs = null, compact = false, children }: Props) {
  const [target, play] = usePlayer();
  const list = moments?.moments ?? [];
  const query = moments?.searchedAs ?? question;
  return (
    <div className="space-y-8">
      <CourseStrip lectures={lectures} moments={list} play={play} />
      <div className="grid gap-6 lg:grid-cols-12">
        <div className={`self-start lg:sticky lg:top-4 lg:order-last lg:col-span-5 ${target ? "max-sm:sticky max-sm:top-0 max-sm:z-20 max-sm:-mx-4" : "max-lg:hidden"}`}>
          <Player lectures={lectures} target={target} />
        </div>
        <div className="min-w-0 space-y-6 lg:col-span-7">
          {children}
          {answer && moments && <AnswerPanel answer={answer} moments={moments} language={language} play={play} feedback={!compact} />}
          {!compact && list.length > 0 && (
            <section aria-labelledby="moments-heading" className="space-y-3">
              <h2 id="moments-heading">Moments</h2>
              {moments?.notices.includes("embed_failed") && <p className="text-base text-muted">Search is running on keywords only right now, so results may be weaker.</p>}
              <ol className="space-y-3">
                {list.map((m, i) => <MomentCard key={m.chunkId} moment={m} rank={i + 1} query={query} play={play} lecture={lectures.find((l) => l.id === m.lecture)} />)}
              </ol>
            </section>
          )}
          {!compact && moments && <RetrievalXray event={moments} totalMs={totalMs} />}
          {!compact && answer?.status === "answered" && <Quiz key={answer.key} moments={list} language={language} play={play} />}
          {!compact && <Notes lectures={lectures} play={play} />}
        </div>
      </div>
    </div>
  );
}

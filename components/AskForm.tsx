"use client";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { handOff, type AskRequest } from "@/lib/api-client";
import { lectureNumber } from "@/lib/time";
import type { Language, Lecture } from "@/lib/types";

type Props = {
  lectures: Pick<Lecture, "id" | "title">[];
  initial?: Partial<AskRequest>;
  busy?: boolean;
  /** Without this, the form opens /ask and runs the question there. */
  onAsk?: (request: AskRequest) => void;
};

export default function AskForm({ lectures, initial, busy = false, onAsk }: Props) {
  const id = useId();
  const router = useRouter();
  const [question, setQuestion] = useState(initial?.question ?? "");
  const [lecture, setLecture] = useState(initial?.lecture ?? "");
  const [language, setLanguage] = useState<Language>(initial?.language ?? "en");
  const [dense, setDense] = useState(initial?.mode === "dense");
  const [problem, setProblem] = useState("");
  const off = lectures.length === 0;

  function submit() {
    const text = question.trim();
    if (busy || off) return;
    if (text.length < 3) return setProblem("Write a question with at least 3 characters.");
    setProblem("");
    const request: AskRequest = { question: text, lecture: lecture || null, language, mode: dense ? "dense" : "full" };
    if (onAsk) return onAsk(request);
    handOff(request);
    router.push(`/ask?q=${encodeURIComponent(text)}`);
  }

  return (
    <form className="panel space-y-4 p-4 sm:p-5" onSubmit={(e) => { e.preventDefault(); submit(); }}>
      <div>
        <label htmlFor={`${id}-q`} className="font-semibold">Your question about the course</label>
        <textarea id={`${id}-q`} className="field mt-1 block resize-y" rows={2} maxLength={300} value={question}
          lang={language === "hi" ? "hi" : undefined} placeholder="Why does boosting use weighted errors?"
          aria-describedby={`${id}-help${problem ? ` ${id}-problem` : ""}`} aria-invalid={problem ? true : undefined}
          onChange={(e) => setQuestion(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); submit(); }
          }} />
        {problem && <p id={`${id}-problem`} role="alert" className="mt-1 text-error">{problem}</p>}
        <p id={`${id}-help`} className="mt-1 text-base text-muted">Don&apos;t enter personal information.</p>
      </div>
      <div className="flex flex-wrap items-end gap-4">
        <div className="min-w-0 flex-[2_1_14rem]">
          <label htmlFor={`${id}-l`} className="text-base">Search in</label>
          <select id={`${id}-l`} className="field" value={lecture} onChange={(e) => setLecture(e.target.value)}>
            <option value="">All lectures</option>
            {lectures.map((l) => <option key={l.id} value={l.id}>{lectureNumber(l.id)}: {l.title}</option>)}
          </select>
        </div>
        <div className="flex-[1_1_9rem]">
          <label htmlFor={`${id}-g`} className="text-base">Language</label>
          <select id={`${id}-g`} className="field" value={language} onChange={(e) => setLanguage(e.target.value as Language)}>
            <option value="en">English</option>
            <option value="hi" lang="hi">हिन्दी</option>
            <option value="hinglish">Hinglish</option>
          </select>
        </div>
        <button type="submit" className="btn w-full sm:w-auto sm:px-8" disabled={busy || off}>{busy ? "Asking…" : "Ask"}</button>
      </div>
      <label className="flex min-h-11 items-center gap-2 text-base">
        <input type="checkbox" className="size-5 shrink-0 accent-board" checked={dense} onChange={(e) => setDense(e.target.checked)} />
        <span>Dense search only <span className="text-muted">(no keywords or reranking, for comparison)</span></span>
      </label>
    </form>
  );
}

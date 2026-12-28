"use client";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { ask, failure, takeHandOff, type AskFailure, type AskRequest } from "@/lib/api-client";
import type { Example } from "@/lib/site";
import type { AnswerEvent, Lecture, MomentsEvent, SavedAnswer } from "@/lib/types";
import AnswerView from "./AnswerView";
import AskForm from "./AskForm";
import ExampleList from "./ExampleList";
import StatusMessage from "./StatusMessage";

type State = {
  request: AskRequest | null;
  phase: "idle" | "searching" | "writing" | "done";
  moments: MomentsEvent | null;
  answer: AnswerEvent | null;
  totalMs: number | null;
  problem: AskFailure | null;
};
const IDLE: State = { request: null, phase: "idle", moments: null, answer: null, totalMs: null, problem: null };

type Props = { lectures: Lecture[]; examples: Example[]; question?: string; saved?: SavedAnswer };

export default function AskExperience({ lectures, examples, question = "", saved }: Props) {
  const [state, setState] = useState<State>(() => saved
    ? {
        ...IDLE, phase: "done", moments: saved.moments, answer: { ...saved.answer, cached: true },
        request: { question: saved.question, lecture: null, language: saved.language, mode: "full" },
      }
    : IDLE);
  const [initial, setInitial] = useState<{ n: number; request: Partial<AskRequest> }>({ n: 0, request: state.request ?? { question } });
  const [copied, setCopied] = useState(false);
  const running = useRef<AbortController | null>(null);
  const results = useRef<HTMLDivElement>(null);

  async function run(request: AskRequest) {
    running.current?.abort();
    const controller = new AbortController();
    running.current = controller;
    const update = (change: Partial<State>) => {
      if (running.current === controller) setState((old) => ({ ...old, ...change }));
    };
    setCopied(false);
    setState({ ...IDLE, request, phase: "searching" });
    window.history.replaceState(null, "", `/ask?q=${encodeURIComponent(request.question)}`);
    // On a phone the form fills the screen. Scroll to the results, but leave the focus where it is.
    requestAnimationFrame(() => {
      const box = results.current;
      if (box && box.getBoundingClientRect().top > window.innerHeight * 0.6) box.scrollIntoView({ block: "start" });
    });
    let answered = false;
    try {
      await ask(request, {
        moments: (moments) => update({ moments, phase: "writing" }),
        answer: (answer) => { answered = true; update({ answer, phase: "done" }); },
        done: (totalMs) => update({ totalMs }),
      }, controller.signal);
      if (!answered) throw null;
    } catch (error) {
      if (!answered) update({ phase: "done", problem: failure(error) });
    }
  }

  const start = useEffectEvent(() => {
    const request = question ? takeHandOff(question) : null;
    if (!request) return;
    setInitial({ n: 1, request });
    void run(request);
  });
  useEffect(() => {
    const timer = setTimeout(() => start());
    return () => clearTimeout(timer);
  }, []);

  async function share() {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/ask?q=${encodeURIComponent(state.request!.question)}`);
      setCopied(true);
    } catch { /* clipboard blocked: the address bar holds the same link */ }
  }

  const { phase, moments, answer, problem, request } = state;
  const count = moments?.moments.length ?? 0;
  const found = `${count} ${count === 1 ? "moment" : "moments"}`;
  const spoken = phase === "searching" ? "Searching" : phase === "writing" ? `${found} found` : problem ? problem.message : answer ? "Answer ready" : "";

  return (
    <div className="space-y-8">
      <AskForm key={initial.n} lectures={lectures} initial={initial.request} busy={phase === "searching" || phase === "writing"} onAsk={run} />
      <p role="status" className="sr-only">{spoken}</p>
      {phase === "idle" && (
        <section aria-labelledby="try-heading" className="space-y-3">
          <h2 id="try-heading">{question ? "Press Ask to run this question, or try an example" : "Try an example"}</h2>
          <ExampleList examples={examples} />
        </section>
      )}
      <div ref={results} className="scroll-mt-4">
      <AnswerView key={request?.question ?? ""} lectures={lectures} question={request?.question ?? ""} language={request?.language ?? "en"}
        moments={moments} answer={answer} totalMs={state.totalMs}>
        {request && (
          <div className="flex flex-wrap items-start justify-between gap-3">
            <h2 className="min-w-0 flex-1 basis-60 break-words" lang={request.language === "hi" ? "hi" : undefined}>{request.question}</h2>
            {answer && <button type="button" className="btn-quiet" onClick={share}><span role="status">{copied ? "Link copied" : "Copy link"}</span></button>}
          </div>
        )}
        {request?.mode === "dense" && <p className="text-base text-muted">Dense search only. Keywords and reranking are off for this result.</p>}
        {phase === "searching" && <StatusMessage title={request?.lecture ? "Searching the lecture…" : `Searching ${lectures.length} lectures…`} />}
        {phase === "writing" && <StatusMessage title={`Found ${found}. Writing the answer…`} />}
        {problem && (
          <StatusMessage tone="error" title={problem.message}>
            {problem.code === "RATE_LIMITED" && examples.some((e) => e.saved) && <div className="pt-2"><ExampleList examples={examples.filter((e) => e.saved)} /></div>}
          </StatusMessage>
        )}
      </AnswerView>
      </div>
    </div>
  );
}

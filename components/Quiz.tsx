"use client";
import { useId, useState } from "react";
import { failure, post } from "@/lib/api-client";
import { lectureOf } from "@/lib/time";
import type { Language, Moment, QuizQuestion } from "@/lib/types";
import Citation, { type Play } from "./Citation";
import StatusMessage from "./StatusMessage";

export default function Quiz({ moments, language, play }: { moments: Moment[]; language: Language; play: Play }) {
  const name = useId();
  const [questions, setQuestions] = useState<QuizQuestion[] | null>(null);
  const [picked, setPicked] = useState<Record<number, number>>({});
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const starts = new Map(moments.flatMap((m) => m.lines).map((l) => [l.id, l.start]));

  async function load() {
    setBusy(true);
    setProblem("");
    try {
      const response = await post("/api/quiz", { lines: [...starts.keys()].slice(0, 120), language });
      setQuestions(((await response.json()) as { questions: QuizQuestion[] }).questions);
      setPicked({});
    } catch (error) {
      setProblem(failure(error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby={`${name}-h`} className="space-y-3">
      <h2 id={`${name}-h`}>Check yourself</h2>
      {!questions && (
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" className="btn-quiet" onClick={load} disabled={busy}>{busy ? "Writing questions…" : "Make a quiz from these moments"}</button>
          <span className="text-base text-muted">Counts as one question.</span>
        </div>
      )}
      <div role="status">{problem && <StatusMessage tone="error" title={problem} />}</div>
      {questions?.map((q, i) => {
        const choice = picked[i];
        const answered = choice !== undefined;
        return (
          <fieldset key={i} className="panel p-4 sm:p-5" lang={language === "hi" ? "hi" : undefined}>
            <legend className="sr-only">Question {i + 1}</legend>
            <p className="font-semibold">{i + 1}. {q.question}</p>
            <div className="mt-2">
              {q.options.map((option, n) => (
                <label key={n} className="flex min-h-11 items-center gap-3 py-1">
                  <input type="radio" name={`${name}-${i}`} className="size-5 shrink-0 accent-board" checked={choice === n}
                    onChange={() => { if (!answered) setPicked({ ...picked, [i]: n }); }} />
                  <span>{option}{answered && n === q.correct && <strong> (correct answer)</strong>}</span>
                </label>
              ))}
            </div>
            <div role="status" className="mt-2 flex flex-wrap items-center gap-2" lang="en">
              {answered && (
                <>
                  <span className="font-semibold">{choice === q.correct ? "Correct." : "Not quite."}</span>
                  <span>Hear it explained:</span>
                  <Citation lecture={lectureOf(q.line)} seconds={starts.get(q.line) ?? 0} play={play} />
                </>
              )}
            </div>
          </fieldset>
        );
      })}
    </section>
  );
}

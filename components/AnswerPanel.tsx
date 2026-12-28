"use client";
import { lectureOf } from "@/lib/time";
import type { AnswerEvent, Language, MomentsEvent } from "@/lib/types";
import Citation, { type Play } from "./Citation";
import Feedback from "./Feedback";
import StatusMessage from "./StatusMessage";

type Props = { answer: AnswerEvent; moments: MomentsEvent; language: Language; play: Play; feedback?: boolean };

export default function AnswerPanel({ answer, moments, language, play, feedback = true }: Props) {
  if (answer.status === "not_covered") {
    return <StatusMessage title="The lectures don't seem to cover this.">{moments.moments.length > 0 && "These are the closest moments."}</StatusMessage>;
  }
  if (answer.status === "moments_only") {
    return <StatusMessage title="Written answers are paused right now.">These moments best match your question.</StatusMessage>;
  }
  const starts = new Map(moments.moments.flatMap((m) => m.lines).map((l) => [l.id, l.start]));
  return (
    <section aria-labelledby="answer-heading" className="panel space-y-4 p-4 sm:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="answer-heading">Answer</h2>
        {answer.cached && <span className="text-base text-muted">Saved answer</span>}
      </div>
      <div className="space-y-3" lang={language === "hi" ? "hi" : undefined}>
        {answer.sentences.map((s, i) => (
          <p key={i}>
            {s.text}{" "}
            <span className="inline-flex flex-wrap gap-1.5 align-middle" lang="en">
              {s.lines.map((id) => <Citation key={id} lecture={lectureOf(id)} seconds={starts.get(id) ?? 0} play={play} />)}
            </span>
          </p>
        ))}
      </div>
      <p className="text-base text-muted">
        Each sentence is linked to the transcript by an AI model. Play the moment to check it.
        {answer.removed > 0 && ` ${answer.removed} ${answer.removed === 1 ? "sentence was" : "sentences were"} removed for having no valid link.`}
        {answer.model && ` Written by ${answer.model}.`}
      </p>
      {feedback && <Feedback answerKey={answer.key} />}
    </section>
  );
}

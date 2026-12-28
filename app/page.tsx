import Link from "next/link";
import AnswerView from "@/components/AnswerView";
import AskForm from "@/components/AskForm";
import ExampleList from "@/components/ExampleList";
import { IndexMissing } from "@/components/StatusMessage";
import { savedAnswers } from "@/lib/demo";
import { exampleLinks } from "@/lib/examples";
import { findIndex } from "@/lib/index-store";
import { loadResults, percent } from "@/lib/results";

function headlineNumbers() {
  const { retrieval, answers } = loadResults();
  const live = retrieval?.systems.find((s) => s.id === "D")?.metrics.hit5;
  const refused = answers?.notCoveredRefused ?? retrieval?.refusal?.notCoveredRefused;
  const support = answers?.citation.support;
  return [
    live && [percent(live.value), "of test questions had a correct moment in the top five"],
    refused && [percent(refused.value), "of questions outside the course were refused"],
    support && [percent(support.value), "of answer sentences were supported by the lines they link to"],
  ].filter((x) => !!x);
}

export default function Home() {
  const index = findIndex();
  const lectures = index?.lectures ?? [];
  const example = savedAnswers().find((s) => s.answer.status === "answered");
  const numbers = headlineNumbers();
  return (
    <div className="space-y-12">
      <section className="space-y-6">
        <div className="space-y-3">
          <h1>Find the moment it was explained.</h1>
          <p className="max-w-[60ch] text-muted">
            Ask about MIT&apos;s 6.034 AI course. Get a short answer, with every sentence linked to the second it was said.
          </p>
        </div>
        {!index && <IndexMissing />}
        <AskForm lectures={lectures.map(({ id, title }) => ({ id, title }))} />
        <div className="space-y-2">
          <p className="font-semibold">Try one of these</p>
          <ExampleList examples={exampleLinks().slice(0, 4)} />
        </div>
      </section>
      {index && (
        <AnswerView compact lectures={lectures} question={example?.question ?? ""} language={example?.language ?? "en"}
          moments={example?.moments ?? null} answer={example ? { ...example.answer, cached: true } : null}>
          {example ? <h2>{example.question}</h2>
            : <p className="text-muted">The strip above is the whole course, one bar per lecture. Your matches will light up on it.</p>}
        </AnswerView>
      )}
      {numbers.length > 0 && (
        <section aria-labelledby="measured" className="space-y-3">
          <h2 id="measured">Measured, not claimed</h2>
          <dl className="grid gap-4 sm:grid-cols-3">
            {numbers.map(([value, label]) => (
              <div key={label} className="flex flex-col-reverse justify-end border-t-2 border-board pt-2">
                <dt className="text-base text-muted">{label}</dt><dd className="font-head text-3xl">{value}</dd>
              </div>
            ))}
          </dl>
          <p><Link href="/results" className="link">See the method, intervals and failures</Link></p>
        </section>
      )}
    </div>
  );
}

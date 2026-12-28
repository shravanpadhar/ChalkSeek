import type { Metadata } from "next";
import ResultsTable, { Interval } from "@/components/ResultsTable";
import { loadResults, METRICS, show, type RunInfo } from "@/lib/results";

export const metadata: Metadata = { title: "Results" };

const NotYet = () => <p className="text-muted">Not measured yet</p>;
const Run = ({ run }: { run: RunInfo }) => (
  <p className="text-base text-muted">
    Run on {run.date.slice(0, 10)} at commit <span className="font-mono">{run.commit.slice(0, 7)}</span>, index <span className="font-mono">{run.indexVersion}</span>. Models: {run.models.join(", ")}.
  </p>
);

export default function ResultsPage() {
  const { retrieval, answers, hindi, transcription, failures } = loadResults();
  const refusal = answers ?? retrieval?.refusal;
  return (
    <div className="space-y-12">
      <div className="space-y-3">
        <h1>Results</h1>
        <p className="max-w-[68ch] text-muted">Every number here is read from a file that the evaluation scripts wrote. Small grey ranges are 95% intervals.</p>
      </div>

      <section className="space-y-4">
        <h2>Does it find the right moment?</h2>
        {retrieval ? (
          <>
            <ResultsTable results={retrieval} caption={`${retrieval.questions.answerable} answerable test questions. Higher is better, except for seek error.`} />
            <h3>Does each step help?</h3>
            <ul className="space-y-1">
              {retrieval.differences.map((d) => (
                <li key={`${d.from}${d.to}${d.metric}`}>
                  {d.from} to {d.to}, {METRICS[d.metric]}:{" "}
                  {d.clear
                    ? <><strong>{d.change.value > 0 ? "better" : "worse"}</strong> <Interval stat={d.change} format={(n) => `${n > 0 ? "+" : ""}${show(d.metric, n)}`} /></>
                    : "no clear difference"}
                </li>
              ))}
            </ul>
            <Run run={retrieval.run} />
          </>
        ) : <NotYet />}
      </section>

      <section className="space-y-3">
        <h2>Does it refuse when it should?</h2>
        {refusal ? (
          <dl className="space-y-1">
            <div><dt className="inline">Questions outside the course that were refused: </dt><dd className="inline"><Interval stat={refusal.notCoveredRefused} /></dd></div>
            <div><dt className="inline">Answerable questions wrongly refused: </dt><dd className="inline"><Interval stat={refusal.answerableRefused} /></dd></div>
          </dl>
        ) : <NotYet />}
        {refusal && <p className="text-base text-muted">{answers ? "Measured on the whole system: score threshold, then answer model." : "Measured on the score threshold alone, before the answer model."}</p>}
      </section>

      <section className="space-y-3">
        <h2>Do the cited lines support the answer?</h2>
        {answers ? (
          <>
            <p>Sentences supported by their lines: <Interval stat={answers.citation.support} /></p>
            <p className="text-base text-muted">
              A person labelled {answers.citation.humanSentences} sentences. An AI judge labelled {answers.citation.judgeSentences}.
              {answers.citation.agreement && <> Where both did, they agreed: <Interval stat={answers.citation.agreement} />.</>}
            </p>
            <Run run={answers.run} />
          </>
        ) : <NotYet />}
      </section>

      <section className="space-y-3">
        <h2>Hindi and Hinglish questions</h2>
        {hindi ? <ResultsTable results={hindi} caption={`${hindi.questions.answerable} questions, translated to English before search. Reported separately from the main test.`} /> : <NotYet />}
      </section>

      <section className="space-y-3">
        <h2>How accurate are the transcripts?</h2>
        {transcription && Object.keys(transcription).length > 0 ? (
          <>
            <ul>{Object.entries(transcription).map(([id, t]) => <li key={id}>Lecture {id}: <span className="font-mono">{(t.wer * 100).toFixed(1)}%</span> word error rate over {t.reference_words.toLocaleString("en")} words</li>)}</ul>
            <p className="max-w-[68ch] text-base text-muted">Compared with MIT&apos;s captions, which exist for these lectures only. Captions are edited, so part of the difference is not a transcription mistake.</p>
          </>
        ) : <NotYet />}
      </section>

      <section className="space-y-3">
        <h2>Where it fails</h2>
        {failures?.length ? (
          <ul className="space-y-3">{failures.map((f) => (
            <li key={f.question} className="panel p-4"><h3>{f.question}</h3><p className="mt-1">What happened: {f.got}</p><p className="text-muted">Cause: {f.cause}</p></li>
          ))}</ul>
        ) : <NotYet />}
      </section>

      <section className="max-w-[68ch] space-y-3">
        <h2>Method</h2>
        <p>The plan is 120 questions: 90 the course answers and 30 it does not. For each answerable question, every correct time range is marked by watching the video. 40 questions are used for tuning and 80 are kept for the test.</p>
        <ul className="list-disc space-y-1 pl-5">
          <li><strong>Hit@1 and Hit@5:</strong> a result overlaps a correct time range.</li>
          <li><strong>MRR@10:</strong> how high the first correct result sits.</li>
          <li><strong>Recall at 1,500 tokens:</strong> a correct result is found within the same amount of text. This compares short segments and long chunks fairly. Tokens are estimated as four characters each.</li>
          <li><strong>Seek error:</strong> seconds between the start of the first result and the nearest correct start, when the first result is in a correct lecture.</li>
          <li><strong>Intervals:</strong> 95% bootstrap over questions. If the interval of a difference includes zero, we say “no clear difference”.</li>
        </ul>
        <h2 className="pt-4">Limits</h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>One course and one lecturer. Results may not carry over to other courses.</li>
          <li>One person marked the correct ranges, so other fair answers may be missed.</li>
          <li>A valid link proves that the line exists and was shown to the model. It does not prove that the line supports the sentence, which is why support is measured separately.</li>
        </ul>
      </section>
    </div>
  );
}

import type { Metadata } from "next";
import { CC, COURSE, REPO } from "@/lib/site";

export const metadata: Metadata = { title: "How it works" };

const OFFLINE = [
  ["Transcribe", "Whisper large-v3 turns the 23 lecture videos into text, with a time for every word."],
  ["Split into lines", "Words are joined into lines of one sentence, or up to 25 words. Each line has its own ID and exact time."],
  ["Group into chunks", "Neighbouring lines form chunks of about 60 seconds. Each shares about 15 seconds with the next, so an explanation is not cut in half."],
  ["Embed", "bge-m3 turns each chunk into 1,024 numbers that describe its meaning. They are stored as small integers in the repository."],
];
const LIVE = [
  ["Check", "The question is checked, then looked up among saved answers. Limits keep the free AI quotas from running out."],
  ["Search twice", "Dense search finds chunks with a similar meaning. BM25 finds chunks with the same words. Each returns 40."],
  ["Fuse", "Reciprocal rank fusion merges both lists by rank, because their scores can't be compared. 30 chunks stay."],
  ["Rerank", "A reranker reads the question and each chunk together, and puts the best first. Chunks that repeat a better one are dropped, and six stay."],
  ["Show the moments", "You can watch them right away, while the answer is being written."],
  ["Decide", "If even the best score is weak, ChalkSeek says the lectures don't cover the question, without calling a model."],
  ["Write", "Gemini writes two to five sentences using only the numbered lines. If it is unavailable, a smaller Gemini model or Groq takes over."],
  ["Check the links", "The server removes every line ID the model was not shown, and every sentence left without one."],
];
const STACK = [
  ["Web app", "Next.js, TypeScript, Tailwind CSS, on Vercel"],
  ["Search", "Index files held in memory, with BM25 and fusion written for this project"],
  ["Embeddings and reranking", "bge-m3 and bge-reranker-base on Cloudflare Workers AI"],
  ["Answers", "Gemini, then Groq"],
  ["Limits, cache and feedback", "Neon Postgres. Questions and IP addresses are never stored"],
  ["Transcription", "faster-whisper on Kaggle, run once"],
];

function Steps({ steps }: { steps: string[][] }) {
  return (
    <ol className="border-l-2 border-board">
      {steps.map(([name, text], i) => (
        <li key={name} className="relative pb-5 pl-8 last:pb-0">
          <span aria-hidden="true" className="absolute -left-[15px] top-0 flex size-7 items-center justify-center rounded-full border-2 border-board bg-page font-mono text-sm">{i + 1}</span>
          <h3>{name}</h3>
          <p className="max-w-[60ch] text-muted">{text}</p>
        </li>
      ))}
    </ol>
  );
}

export default function HowItWorks() {
  return (
    <div className="space-y-12">
      <div className="space-y-3">
        <h1>How it works</h1>
        <p className="max-w-[68ch] text-muted">The heavy work happens once, before the site goes live. After that, each question needs only a few small API calls.</p>
      </div>
      <div className="grid gap-12 pl-4 lg:grid-cols-2">
        <section className="space-y-5"><h2 className="-ml-4">Once, before launch</h2><Steps steps={OFFLINE} /></section>
        <section className="space-y-5"><h2 className="-ml-4">For every question</h2><Steps steps={LIVE} /></section>
      </div>
      <section className="max-w-[68ch] space-y-3">
        <h2>What the links do and don&apos;t prove</h2>
        <p>Every sentence is linked to the transcript. That means the line exists and the model was given it. It does not mean the sentence is true, or that the line fully supports it. Play the moment and judge for yourself.</p>
      </section>
      <section className="space-y-3">
        <h2>Stack</h2>
        <dl className="panel divide-y divide-line">
          {STACK.map(([part, choice]) => (
            <div key={part} className="px-4 py-3 sm:flex sm:gap-6"><dt className="font-semibold sm:w-64 sm:shrink-0">{part}</dt><dd className="text-muted">{choice}</dd></div>
          ))}
        </dl>
      </section>
      <section className="max-w-[68ch] space-y-3">
        <h2>Licence and credits</h2>
        <p>
          The lectures are <a className="link" href={COURSE}>MIT OpenCourseWare 6.034</a> by Prof. Patrick Winston. Transcripts and index are shared under <a className="link" href={CC}>CC BY-NC-SA 4.0</a>, and the code under the MIT License. MIT does not endorse this project.
        </p>
        <p>
          The idea was inspired by <a className="link" href="https://github.com/Arykashid/RAG---Based-AI-Assistant">Arykashid&apos;s RAG-Based AI Assistant</a>. ChalkSeek shares no code with it. <a className="link" href={REPO}>Read the source</a>.
        </p>
      </section>
    </div>
  );
}

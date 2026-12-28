import { clock, lectureLabel } from "@/lib/time";
import type { MomentsEvent } from "@/lib/types";

export default function RetrievalXray({ event, totalMs }: { event: MomentsEvent; totalMs: number | null }) {
  const { timings, notices, candidates } = event;
  const steps: [string, number | null][] = [
    ...(timings.translateMs ? [["Translate", timings.translateMs] as [string, number]] : []),
    ["Embed question", timings.embedMs], ["Search", timings.searchMs], ["Rerank", timings.rerankMs], ["Whole request", totalMs],
  ];
  return (
    <details className="panel">
      <summary className="min-h-11 px-4 py-2 font-semibold text-board sm:px-5">Retrieval X-ray: how these moments were found</summary>
      <div className="space-y-4 border-t border-line p-4 text-base sm:p-5">
        {event.searchedAs && <p>Searched in English as: “{event.searchedAs}”</p>}
        {notices.includes("embed_failed") && <p>The embedding service failed, so only keyword search (BM25) ran.</p>}
        {notices.includes("rerank_failed") && <p>The reranker failed, so results are in fusion order and the “not covered” check was skipped.</p>}
        <dl className="flex flex-wrap gap-x-6 gap-y-1">
          {steps.map(([name, ms]) => (
            <div key={name} className="flex gap-2"><dt className="text-muted">{name}</dt><dd className="font-mono">{ms === null ? "–" : `${ms} ms`}</dd></div>
          ))}
        </dl>
        <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Candidate ranks">
          <table className="w-full min-w-[36rem] text-left">
            <caption className="pb-2 text-left text-muted">
              {candidates.length} candidates. Ranks start at 1. A dash means that step did not return the chunk or did not run.
              Chunks that mostly repeat a better one are not shown as moments.
            </caption>
            <thead>
              <tr className="border-b border-control">
                {["Chunk", "Time", "Dense", "BM25", "Fused", "Rerank", "Score", "Shown"].map((h) => <th key={h} scope="col" className="py-1 pr-3 font-semibold">{h}</th>)}
              </tr>
            </thead>
            <tbody className="font-mono">
              {candidates.map((c) => (
                <tr key={c.chunkId} className="border-b border-line">
                  <th scope="row" className="py-1 pr-3 font-normal">{c.chunkId}</th>
                  <td className="pr-3">{lectureLabel(c.lecture)} {clock(c.start)}</td>
                  {[c.ranks.dense, c.ranks.bm25, c.ranks.fused, c.ranks.rerank].map((r, i) => <td key={i} className="pr-3">{r ?? "–"}</td>)}
                  <td className="pr-3">{c.rerankScore?.toFixed(3) ?? "–"}</td>
                  <td>{c.used ? "yes" : "no"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </details>
  );
}

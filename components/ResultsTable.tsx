import { METRICS, percent, show, type Metric, type RetrievalResults, type Stat } from "@/lib/results";

const metrics = Object.keys(METRICS) as Metric[];

export function Interval({ stat, format = percent }: { stat: Stat | null; format?: (n: number) => string }) {
  if (!stat) return <span className="text-muted">Not measured yet</span>;
  return (
    <>
      <span className="font-mono">{format(stat.value)}</span>{" "}
      <span className="whitespace-nowrap font-mono text-sm text-muted">{format(stat.low)} to {format(stat.high)}</span>
    </>
  );
}

export default function ResultsTable({ results, caption }: { results: RetrievalResults; caption: string }) {
  return (
    <div className="panel overflow-x-auto" tabIndex={0} role="region" aria-label={caption}>
      <table className="w-full min-w-[52rem] text-left">
        <caption className="px-4 pt-3 text-left text-base text-muted">{caption}</caption>
        <thead>
          <tr className="border-b border-control">
            <th scope="col" className="px-4 py-2 font-semibold">System</th>
            {metrics.map((m) => <th key={m} scope="col" className="px-3 py-2 font-semibold">{METRICS[m]}</th>)}
          </tr>
        </thead>
        <tbody>
          {results.systems.map((s) => (
            <tr key={s.id} className="border-b border-line align-top last:border-0">
              <th scope="row" className="px-4 py-3 font-normal"><strong>{s.id}.</strong> {s.name}</th>
              {metrics.map((m) => <td key={m} className="px-3 py-3"><Interval stat={s.metrics[m]} format={(n) => show(m, n)} /></td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

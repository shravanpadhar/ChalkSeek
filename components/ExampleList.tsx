import type { Example } from "@/lib/site";

/** Plain links: a saved example must load fresh state, and must work even if scripts are slow. */
export default function ExampleList({ examples }: { examples: Example[] }) {
  return (
    <ul className="flex flex-wrap gap-2">
      {examples.map((e) => (
        <li key={e.question}>
          <a href={e.href} className="btn-quiet text-left">
            {e.question}
            {e.saved && <span className="text-sm font-normal text-muted">saved</span>}
          </a>
        </li>
      ))}
    </ul>
  );
}

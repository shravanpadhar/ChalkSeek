import Link from "next/link";

export default function NotFound() {
  return (
    <div className="space-y-4">
      <h1>This page doesn&apos;t exist.</h1>
      <p className="text-muted">The link may be old, or the lecture may not be in the course.</p>
      <p className="flex flex-wrap gap-2"><Link href="/ask" className="btn">Ask a question</Link><Link href="/lectures" className="btn-quiet">See all lectures</Link></p>
    </div>
  );
}

"use client";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <div className="space-y-4">
      <h1>This page didn&apos;t load.</h1>
      <p className="text-muted">Something went wrong on our side.</p>
      <button type="button" className="btn" onClick={reset}>Try again</button>
    </div>
  );
}

export default function StatusMessage({ tone = "info", title, children }: {
  tone?: "info" | "error"; title: string; children?: React.ReactNode;
}) {
  return (
    <div className={`panel border-l-4 px-4 py-3 ${tone === "error" ? "border-l-error" : "border-l-board"}`}>
      <p className={`font-semibold ${tone === "error" ? "text-error" : ""}`}>{title}</p>
      {children && <div className="mt-1 text-muted">{children}</div>}
    </div>
  );
}

export function IndexMissing() {
  return (
    <StatusMessage title="The lecture index hasn't been built yet.">
      Search and transcripts will work once the 23 lectures have been transcribed and indexed.
    </StatusMessage>
  );
}

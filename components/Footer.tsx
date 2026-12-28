import { CC, COURSE, REPO } from "@/lib/site";

export default function Footer() {
  return (
    <footer className="border-t border-line bg-surface text-base text-muted">
      <div className="mx-auto max-w-6xl space-y-2 px-4 py-6 sm:px-6">
        <p className="max-w-[75ch]">
          Lectures: <a className="link" href={COURSE}>MIT OpenCourseWare 6.034 Artificial Intelligence, Fall 2010</a>,
          Prof. Patrick Winston. Lectures, transcripts and index are under <a className="link" href={CC}>CC BY-NC-SA 4.0</a>.
          Transcripts were made by machine and may contain errors.
        </p>
        <p>ChalkSeek is a non-commercial project. MIT does not endorse it. <a className="link" href={REPO}>Source code</a></p>
      </div>
    </footer>
  );
}

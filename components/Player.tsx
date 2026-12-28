"use client";
import { useCallback, useEffect, useEffectEvent, useRef, useState } from "react";
import type { Lecture } from "@/lib/types";
import { archiveLink, clock, lectureNumber, playsOnYouTube, youtubeSeconds } from "@/lib/time";

/** `n` goes up on every click, so clicking the same time twice seeks again. */
export type PlayTarget = { lecture: string; seconds: number; n: number };

export function usePlayer(): [PlayTarget | null, (lecture: string, seconds: number) => void] {
  const [target, setTarget] = useState<PlayTarget | null>(null);
  const play = useCallback((lecture: string, seconds: number) =>
    setTarget((old) => ({ lecture, seconds, n: (old?.n ?? 0) + 1 })), []);
  return [target, play];
}

const YOUTUBE = "https://www.youtube-nocookie.com";
const SLOW_MS = 10_000;

type FrameProps = { lecture: Lecture; target: PlayTarget; onBlocked: (blocked: boolean) => void };

/** Talks to the YouTube player with postMessage, so no YouTube script runs on our page. */
function YouTubeFrame({ lecture, target, onBlocked }: FrameProps) {
  const frame = useRef<HTMLIFrameElement>(null);
  const ready = useRef(false);
  const [first] = useState(target);

  const post = (message: object) =>
    frame.current?.contentWindow?.postMessage(JSON.stringify({ id: 1, channel: "widget", ...message }), YOUTUBE);
  const command = (func: string, args: unknown[] = []) => post({ event: "command", func, args });
  const seek = () => {
    command("seekTo", [youtubeSeconds(lecture, target.seconds), true]);
    command("playVideo");
  };

  const onMessage = useEffectEvent((event: MessageEvent) => {
    if (event.origin !== YOUTUBE || event.source !== frame.current?.contentWindow) return;
    let name: unknown;
    try {
      name = (typeof event.data === "string" ? JSON.parse(event.data) : event.data)?.event;
    } catch {
      return;
    }
    if (name === "onError") return onBlocked(true);
    if (ready.current) return;
    ready.current = true;
    onBlocked(false);
    command("addEventListener", ["onError"]);
    if (target.n !== first.n) seek(); // a click arrived while the player was loading
  });
  const greet = useEffectEvent(() => post({ event: "listening" }));
  const tooSlow = useEffectEvent(() => onBlocked(true));

  useEffect(() => {
    const listener = (event: MessageEvent) => onMessage(event);
    window.addEventListener("message", listener);
    const timer = setTimeout(() => { if (!ready.current) tooSlow(); }, SLOW_MS);
    return () => {
      window.removeEventListener("message", listener);
      clearTimeout(timer);
    };
  }, []);

  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    if (!loaded) return;
    const timer = setInterval(() => (ready.current ? clearInterval(timer) : greet()), 300);
    return () => clearInterval(timer);
  }, [loaded]);

  const onTarget = useEffectEvent(() => { if (target.n !== first.n && ready.current) seek(); });
  useEffect(() => onTarget(), [target.n]);

  const query = new URLSearchParams({
    enablejsapi: "1", autoplay: "1", playsinline: "1", rel: "0",
    start: String(Math.floor(youtubeSeconds(lecture, first.seconds))), origin: window.location.origin,
  });
  return (
    <iframe ref={frame} className="absolute inset-0 size-full" title={`Lecture ${lectureNumber(lecture.id)}: ${lecture.title}`}
      src={`${YOUTUBE}/embed/${encodeURIComponent(lecture.youtube)}?${query}`} onLoad={() => setLoaded(true)}
      allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowFullScreen />
  );
}

function ArchiveVideo({ lecture, target, onBlocked }: FrameProps) {
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const element = video.current;
    if (!element) return;
    element.currentTime = target.seconds;
    element.play().catch(() => {}); // autoplay may be refused; the controls still work
  }, [target]);
  return (
    <video ref={video} className="absolute inset-0 size-full" controls playsInline src={lecture.video}
      aria-label={`Lecture ${lectureNumber(lecture.id)}: ${lecture.title}`}
      onError={() => onBlocked(true)} onLoadedMetadata={() => onBlocked(false)} />
  );
}

function Screen({ lecture, target }: { lecture: Lecture; target: PlayTarget }) {
  const [blocked, setBlocked] = useState(false);
  const [useArchive, setUseArchive] = useState(!playsOnYouTube(lecture));
  const Video = useArchive ? ArchiveVideo : YouTubeFrame;
  return (
    <>
      <div className="relative aspect-video bg-ink"><Video lecture={lecture} target={target} onBlocked={setBlocked} /></div>
      <div className="space-y-1 px-4 py-2 text-base sm:py-3">
        <p className="truncate font-semibold sm:whitespace-normal">Lecture {lectureNumber(lecture.id)}: {lecture.title}</p>
        {blocked && (
          <p role="status" className="text-error">
            The video didn&apos;t load.{" "}
            {!useArchive && (
              <button type="button" className="link" onClick={() => { setBlocked(false); setUseArchive(true); }}>
                Play the archive.org copy here
              </button>
            )}
          </p>
        )}
        <a className="link inline-flex min-h-6 items-center" href={archiveLink(lecture, target.seconds)} target="_blank" rel="noreferrer">
          Watch on archive.org from {clock(target.seconds)}
        </a>
      </div>
    </>
  );
}

export default function Player({ lectures, target }: { lectures: Lecture[]; target: PlayTarget | null }) {
  const lecture = target && lectures.find((l) => l.id === target.lecture);
  if (!lecture) {
    return (
      <div className="panel hidden aspect-video items-center justify-center p-6 text-center text-muted lg:flex">
        Choose any time to play it here.
      </div>
    );
  }
  return <section aria-label="Video" className="panel overflow-hidden"><Screen key={lecture.id} lecture={lecture} target={target} /></section>;
}

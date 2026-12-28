"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const PAGES = [["/ask", "Ask"], ["/lectures", "Lectures"], ["/results", "Results"], ["/how-it-works", "How it works"]];

export default function Header() {
  const path = usePathname();
  return (
    <header className="border-b border-line bg-surface">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 px-4 sm:px-6">
        <Link href="/" className="inline-flex min-h-11 items-center font-head text-xl text-board">ChalkSeek</Link>
        <nav aria-label="Main" className="-mx-2 flex flex-wrap">
          {PAGES.map(([href, label]) => {
            const active = path === href || path.startsWith(`${href}/`);
            return (
              <Link key={href} href={href} aria-current={active ? "page" : undefined}
                className={`inline-flex min-h-11 items-center px-2 text-base ${active ? "font-semibold text-board underline decoration-2 underline-offset-8" : "text-ink hover:text-board"}`}>
                {label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}

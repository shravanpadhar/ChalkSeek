import type { Metadata } from "next";
import AskExperience from "@/components/AskExperience";
import { IndexMissing } from "@/components/StatusMessage";
import { savedAnswers } from "@/lib/demo";
import { exampleLinks } from "@/lib/examples";
import { findIndex } from "@/lib/index-store";

export const metadata: Metadata = { title: "Ask", robots: { index: false } };

export default async function AskPage({ searchParams }: PageProps<"/ask">) {
  const { q, demo } = await searchParams;
  const question = typeof q === "string" ? q.slice(0, 300) : "";
  const saved = typeof demo === "string" ? savedAnswers().find((s) => s.slug === demo) : undefined;
  const index = findIndex();
  return (
    <div className="space-y-6">
      <h1>Ask the course</h1>
      {!index && <IndexMissing />}
      <AskExperience key={`${question}|${saved?.slug ?? ""}`} lectures={index?.lectures ?? []} examples={exampleLinks()} question={question} saved={saved} />
    </div>
  );
}

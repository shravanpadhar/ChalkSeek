"use client";
import { useState } from "react";
import { failure, post } from "@/lib/api-client";

const REASONS = [["wrong_moment", "Wrong moment"], ["wrong_answer", "Wrong answer"], ["should_refuse", "Should have said “not covered”"], ["other", "Something else"]];

export default function Feedback({ answerKey }: { answerKey: string }) {
  const [step, setStep] = useState<"ask" | "why" | "sent">("ask");
  const [problem, setProblem] = useState("");

  async function send(helpful: boolean, reason: string | null) {
    setProblem("");
    try {
      await post("/api/feedback", { key: answerKey, helpful, reason });
      setStep("sent");
    } catch (error) {
      setProblem(failure(error).message);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2 text-base">
      {step === "ask" && (
        <>
          <span>Was this helpful?</span>
          <button type="button" className="chip" onClick={() => send(true, null)}>Yes</button>
          <button type="button" className="chip" onClick={() => setStep("why")}>No</button>
        </>
      )}
      {step === "why" && (
        <>
          <span>What was wrong?</span>
          {REASONS.map(([value, label]) => <button key={value} type="button" className="chip" onClick={() => send(false, value)}>{label}</button>)}
        </>
      )}
      <span role="status">{step === "sent" ? "Thanks, saved." : problem}</span>
    </div>
  );
}

"use client";

import { useState } from "react";
import { firstSteps, HOW_PAID, type Answers, type CaseFile as File } from "@/lib/casefile";
import { CopyButton } from "./CopyButton";

const EMPTY: Answers = { clicked: false, shared: false, paid: false, installed: false, amount: "", when: "", how: "" };
const DID: { id: "clicked" | "shared" | "paid" | "installed"; label: string }[] = [
  { id: "clicked", label: "I opened the link" },
  { id: "shared", label: "I shared an OTP, PIN or card detail" },
  { id: "paid", label: "I sent money" },
  { id: "installed", label: "I installed an app" },
];

// After a scam verdict: the urgent steps appear at once from fixed rules, while Claude writes the complaint.
export function CaseFile({ text, scamType, language }: { text: string; scamType: string; language: string }) {
  const [a, setA] = useState<Answers>(EMPTY);
  const [state, setState] = useState<"idle" | "writing" | "done">("idle");
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  const set = (patch: Partial<Answers>) => setA((old) => ({ ...old, ...patch }));

  async function write() {
    setState("writing"); setError(""); setFile(null);
    try {
      const res = await fetch("/api/casefile", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text, scamType, language, answers: a }) });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || "The case file didn't finish. Try again in a moment.");
      setFile(j); setState("done");
    } catch (e) {
      setState("idle");
      setError(e instanceof TypeError ? "No internet connection. Reconnect and try again." : (e as Error).message);
    }
  }

  return (
    <section className="card mt-14 p-5 sm:p-8" aria-labelledby="case-title">
      <h3 id="case-title" className="text-white">Already replied, clicked or paid?</h3>
      <p className="mt-2 text-ink-soft">Tick what happened. You get the steps to take first, plus a complaint and a bank message you can paste.</p>

      <div className="mt-5 flex flex-wrap gap-2.5" role="group" aria-label="What happened">
        {DID.map((d) => (
          <label key={d.id} className="tick-chip">
            <input type="checkbox" checked={a[d.id]} onChange={(e) => set({ [d.id]: e.target.checked })} />
            <span>{d.label}</span>
          </label>
        ))}
      </div>

      <div className="mt-5 grid max-w-3xl gap-4 sm:grid-cols-3">
        <label className="field">When did it happen?
          <input value={a.when} maxLength={60} placeholder="Today, about 4 PM" onChange={(e) => set({ when: e.target.value })} />
        </label>
        {a.paid && (
          <>
            <label className="field">How much, in ₹?
              <input value={a.amount} inputMode="decimal" maxLength={20} placeholder="4,999" onChange={(e) => set({ amount: e.target.value })} />
            </label>
            <label className="field">How did you pay?
              <select value={a.how} onChange={(e) => set({ how: e.target.value })}>
                <option value="">Choose</option>
                {HOW_PAID.map((h) => <option key={h}>{h}</option>)}
              </select>
            </label>
          </>
        )}
      </div>

      <button onClick={write} disabled={state === "writing"} className="btn-primary relay mt-6 rounded-2xl px-6 py-3 disabled:opacity-70">
        {state === "writing" ? "Writing your case file…" : state === "done" ? "Write it again" : "Make my case file"}<Arrow />
      </button>
      {error && <p role="alert" className="mt-4 font-semibold text-red">{error}</p>}

      {state !== "idle" && (
        <div className="result-in mt-8 grid gap-8 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]">
          <div>
            <h4 className="font-semibold text-white">Do these first</h4>
            <ol className="mt-3 space-y-3">
              {firstSteps(a).map((s, i) => <li key={s} className="flex gap-3"><b className="font-mono text-red">{i + 1}</b><span>{s}</span></li>)}
            </ol>
            {a.paid && <a href="tel:1930" className="btn-primary mt-5 inline-flex rounded-2xl px-5 py-3">Call 1930 now</a>}
          </div>
          <div className="min-w-0 space-y-6" aria-live="polite">
            {!file ? (
              <div className="space-y-3" role="status">
                <p className="text-ink-soft">Writing your complaint. Start on the steps while you wait.</p>
                {[92, 100, 84, 60].map((w) => <span key={w} className="wait-line" style={{ width: `${w}%` }} />)}
              </div>
            ) : (
              <>
                <p className="text-ink-soft">{file.note}</p>
                <Paper title="Complaint for cybercrime.gov.in" body={file.complaint} />
                {file.bankMessage && <Paper title="Message for your bank" body={file.bankMessage} />}
                {file.evidence.length > 0 && (
                  <div>
                    <h4 className="font-semibold text-white">Keep this evidence</h4>
                    <ul className="mt-3 space-y-2">{file.evidence.map((e) => <li key={e} className="flex gap-3"><span className="text-green" aria-hidden>✓</span><span>{e}</span></li>)}</ul>
                  </div>
                )}
                <p className="text-sm text-ink-soft">
                  {file.model ? `Written by Claude (${file.model}) from your answers.` : ""} Fill the [blanks] and check every line. You file it yourself, and we don&apos;t store it.
                </p>
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

function Paper({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-2xl border hairline bg-white/[0.03] p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h4 className="font-semibold text-white">{title}</h4>
        <CopyButton text={body} />
      </div>
      <p className="mt-3 whitespace-pre-wrap leading-relaxed [overflow-wrap:anywhere]">
        {body.split(/(\[[^\]\n]{2,60}\])/).map((p, i) => (i % 2 ? <mark key={i} className="blank">{p}</mark> : p))}
      </p>
    </div>
  );
}

export function Arrow() {
  return <span className="relay-box" aria-hidden><i>→</i><i>→</i></span>;
}

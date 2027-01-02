import type { Metadata } from "next";
import Link from "next/link";
import data from "@/data/eval-results.json";

export const metadata: Metadata = { title: "How accurate is DECODR" };

type Row = { id: string; label: string; lang: string; type: string; text: string; verdict: string; risk: number | null; model: string; correct: boolean };
type Summary = { ranAt: string; total: number; correct: number; accuracy: number; scamsCaught: number; scamsMissed: number; safeCorrect: number; falseAlarms: number; precision: number; recall: number };

const VERDICT: Record<string, string> = { scam: "Scam", suspicious: "Suspicious", likely_safe: "Likely safe", error: "Error" };

function Table({ rows, title, sub }: { rows: Row[]; title: string; sub: string }) {
  const right = rows.filter((r) => r.correct).length;
  return (
    <section className="mt-14">
      <h2 className="text-white">{title} <span className="font-mono text-lg text-ink-soft">{right}/{rows.length} right</span></h2>
      <p className="mt-2 text-ink-soft">{sub}</p>
      <div className="mt-5 overflow-x-auto rounded-2xl border hairline">
        <table className="w-full min-w-[44rem] text-left text-sm">
          <thead className="bg-white/[0.04] text-ink-soft">
            <tr><th className="px-4 py-3">Result</th><th className="px-4 py-3">Kind</th><th className="px-4 py-3">Message</th><th className="px-4 py-3">DECODR said</th><th className="px-4 py-3 text-right">Risk</th></tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className={`border-t hairline ${r.correct ? "" : "bg-red/[0.07]"}`}>
                <td className="px-4 py-3 font-semibold">{r.correct ? <span className="text-[#4ade80]">✓ Right</span> : <span className="text-red">✗ Wrong</span>}</td>
                <td className="px-4 py-3 text-white">{r.type}<span className="block text-xs text-ink-soft">{r.lang}</span></td>
                <td className="max-w-md px-4 py-3 text-ink-soft"><span className="line-clamp-2">{r.text}</span></td>
                <td className="px-4 py-3 text-white">{VERDICT[r.verdict] ?? r.verdict}</td>
                <td className="px-4 py-3 text-right font-mono text-white">{r.risk ?? "–"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default function AccuracyPage() {
  const s = data.summary as Summary | null;
  const rows = data.results as Row[];
  const models = [...new Set(rows.map((r) => r.model))].join(", ");
  return (
    <main className="relative isolate mx-auto max-w-7xl overflow-x-clip px-4 pb-24 pt-16 sm:px-6">
      <div className="mesh opacity-40" aria-hidden />
      <h1 className="text-4xl font-semibold tracking-[-0.03em] sm:text-6xl"><span className="text-gradient">How accurate is DECODR?</span></h1>
      <p className="mt-4 max-w-3xl text-lg text-ink-soft">
        We ran {s?.total ?? 0} labelled messages through the DECODR check: half are real scam patterns from India, half are
        genuine messages that look similar (bank OTPs, debit alerts, delivery updates, family chats). Every result is listed below,
        right or wrong. &ldquo;Scam&rdquo; and &ldquo;Suspicious&rdquo; both count as a warning.
      </p>

      {s ? (
        <>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { n: `${s.accuracy}%`, l: `overall accuracy (${s.correct} of ${s.total})` },
              { n: `${s.scamsCaught}/${s.scamsCaught + s.scamsMissed}`, l: "scams caught" },
              { n: `${s.falseAlarms}/${s.safeCorrect + s.falseAlarms}`, l: "genuine messages wrongly flagged" },
              { n: `${s.precision}%`, l: "of warnings were real scams" },
            ].map((k) => (
              <div key={k.l} className="card p-6">
                <p className="font-mono text-4xl font-semibold text-white">{k.n}</p>
                <p className="mt-2 text-sm text-ink-soft">{k.l}</p>
              </div>
            ))}
          </div>
          <p className="mt-4 font-mono text-xs text-ink-soft">
            Run on {new Date(s.ranAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" })} IST, with {models}. That was before Claude joined, and a different model can score differently. Rerun it yourself: node scripts/eval.mjs
          </p>
          <Table rows={rows.filter((r) => r.label === "scam")} title="Scam messages" sub="DECODR should warn on every one of these." />
          <Table rows={rows.filter((r) => r.label === "safe")} title="Genuine messages" sub="DECODR should call these likely safe." />
        </>
      ) : (
        <p className="mt-10 text-ink-soft">No test run yet.</p>
      )}

      <p className="mt-12 text-ink-soft">
        A small test set, not a guarantee. If DECODR gets a message wrong, <Link href="/#check" className="text-red underline">check it again</Link> and
        trust your instincts: real banks and police never ask for OTP, PIN or money on a call.
      </p>
    </main>
  );
}

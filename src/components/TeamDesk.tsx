"use client";

import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { MAX_MESSAGES, ruleRow, splitMessages, type Row, type TeamReport } from "@/lib/team";
import { VERDICT } from "./Result";
import { Arrow } from "./CaseFile";
import { CopyButton } from "./CopyButton";

const SAMPLE = [
  "Dear vendor, our bank account has changed. Send this month's payment of Rs 84,500 to the new account today itself. Do not call, I am in a meeting. -Accounts",
  "123456 is your OTP for login to HDFC Bank NetBanking. Do not share it with anyone. -HDFC Bank",
  "India Post: your parcel is held due to an incomplete address. Pay Rs 25 at http://indiapost-redelivery.top within 12 hours or it will be returned.",
  "Your Swiggy order is out for delivery. Share PIN 4821 with the delivery partner at your door.",
  "Sir I have paid Rs 12,000 by mistake to your shop UPI, screenshot attached. Please approve the request I sent and return it urgently.",
].join("\n\n");
const KEEP = "decodr-team-draft"; // survives the trip to Stripe's checkout and back

type Status = { on: boolean; payments: boolean; claude: boolean };
const NOTICE: Record<string, { text: string; bad?: boolean }> = {
  on: { text: "The Team plan is on for this browser. Your messages are still here." },
  cancelled: { text: "Checkout was closed. Nothing was charged." },
  problem: { text: "Stripe hasn't confirmed that payment, so the plan isn't on. Nothing was unlocked.", bad: true },
};

export function TeamDesk({ price }: { price: number }) {
  const [raw, setRaw] = useState("");
  const [plan, setPlan] = useState<Status | null>(null);
  const [notice, setNotice] = useState<{ text: string; bad?: boolean } | null>(null);
  const [busy, setBusy] = useState<"" | "report" | "pay" | "portal">("");
  const [error, setError] = useState("");
  const [report, setReport] = useState<{ for: string; data: TeamReport } | null>(null);

  useEffect(() => {
    try { setRaw(sessionStorage.getItem(KEEP) ?? ""); } catch {}
    const q = new URLSearchParams(location.search).get("plan");
    if (q && NOTICE[q]) { setNotice(NOTICE[q]); history.replaceState(null, "", "/teams"); }
    fetch("/api/plan").then((r) => r.json()).then(setPlan).catch(() => setPlan({ on: false, payments: false, claude: false }));
  }, []);
  useEffect(() => { try { sessionStorage.setItem(KEEP, raw); } catch {} }, [raw]);

  // Rule results show while typing, with no server call. Claude's rows replace them when the report lands.
  const typed = useDeferredValue(raw);
  const all = useMemo(() => splitMessages(typed), [typed]);
  const messages = useMemo(() => all.slice(0, MAX_MESSAGES), [all]);
  const rules = useMemo(() => messages.map((m, i) => ruleRow(m, i + 1)), [messages]);
  const live = report?.for === typed ? report.data : null;
  const rows: Row[] = live?.rows ?? rules;
  const risky = rows.filter((r) => r.verdict !== "likely_safe").length;

  async function go(path: string, kind: "pay" | "portal") {
    setBusy(kind); setError("");
    try {
      const res = await fetch(path, { method: "POST" });
      const j = await res.json();
      if (!res.ok || !j.url) throw new Error(j.error || "That page didn't open. Try again in a moment.");
      location.assign(j.url);
    } catch (e) { setBusy(""); setError(e instanceof TypeError ? "No internet connection. Reconnect and try again." : (e as Error).message); }
  }
  async function makeReport() {
    setBusy("report"); setError("");
    try {
      const res = await fetch("/api/briefing", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ messages }) });
      const j = await res.json();
      if (res.status === 402) setPlan((p) => (p ? { ...p, on: false } : p));
      if (!res.ok) throw new Error(j.error || "The report didn't finish. Try again in a moment.");
      setReport({ for: raw, data: j });
    } catch (e) { setError(e instanceof TypeError ? "No internet connection. Reconnect and try again." : (e as Error).message); }
    setBusy("");
  }

  // The rules alone can't call a message genuine: a clean-looking vendor fraud scores low too.
  const ruleOnlyLow = (r: Row) => !live && r.verdict === "likely_safe";

  return (
    <>
      {notice && <p role="status" className={`mb-6 rounded-2xl px-4 py-3 font-semibold ${notice.bad ? "bg-red-wash text-red" : "bg-green-wash text-green"}`}>{notice.text}</p>}
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        <div>
          <div className="flex items-end justify-between gap-4">
            <label htmlFor="team-in" className="font-semibold text-white">Messages your team received</label>
            <button type="button" onClick={() => setRaw(SAMPLE)} className="-my-2 min-h-11 shrink-0 text-red"><span className="ink-link">Use a sample</span></button>
          </div>
          <textarea id="team-in" value={raw} rows={14} onChange={(e) => setRaw(e.target.value)} aria-describedby="team-help"
            placeholder="Paste messages here, with an empty line between them."
            className="mt-2 w-full resize-y rounded-2xl border border-white/12 bg-white/[0.04] px-4 py-3 leading-relaxed text-ink outline-none placeholder:text-ink-soft focus:border-white/40" />
          <p id="team-help" className="mt-2 text-sm text-ink-soft">
            {all.length > MAX_MESSAGES ? `${all.length} messages pasted. The first ${MAX_MESSAGES} are read.` : `Leave an empty line between messages. Up to ${MAX_MESSAGES} at a time.`}
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            {plan?.on ? (
              <>
                <button onClick={makeReport} disabled={!messages.length || busy !== ""} className="btn-primary relay rounded-2xl px-6 py-3 disabled:opacity-60">
                  {busy === "report" ? "Claude is reading…" : "Write the team report"}<Arrow />
                </button>
                <button onClick={() => go("/api/plan/portal", "portal")} disabled={busy !== ""} className="btn-ghost min-h-11 rounded-2xl px-5 py-3">Manage plan</button>
              </>
            ) : (
              <button onClick={() => go("/api/plan/checkout", "pay")} disabled={busy !== "" || !plan?.payments} className="btn-primary relay rounded-2xl px-6 py-3 disabled:opacity-60">
                {busy === "pay" ? "Opening Stripe…" : `Get the Team plan, ₹${price} a month`}<Arrow />
              </button>
            )}
          </div>
          {plan && !plan.payments && <p className="mt-3 text-sm text-ink-soft">Payments aren&apos;t set up on this site yet. The rule check beside this box is free and works now.</p>}
          {plan?.payments && !plan.on && <p className="mt-3 text-sm text-ink-soft">Stripe test mode: no real money moves. Pay with card 4242 4242 4242 4242, any future date and any CVC.</p>}
          {error && <p role="alert" className="mt-3 font-semibold text-red">{error}</p>}
        </div>

        <section aria-label="Results" aria-busy={busy === "report"}>
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="!text-xl text-white">{rows.length ? live ? `${risky} of ${rows.length} need care` : `${risky} of ${rows.length} flagged by the rules` : "Results show here as you paste"}</h2>
            {rows.length > 0 && <span className="shrink-0 text-sm text-ink-soft">{live ? "Read by Claude" : "Rule check"}</span>}
          </div>
          {rows.length > 0 && !live && <p className="mt-2 text-sm text-ink-soft">Not flagged doesn&apos;t mean safe. Rules miss scams with no usual words or links, like a changed bank account.</p>}
          <ol className={`mt-3 divide-y divide-white/10 border-y hairline ${busy === "report" ? "reading" : ""}`}>
            {rows.map((r) => (
              <li key={r.n} className="grid grid-cols-[1.6rem_minmax(0,1fr)_auto] gap-x-3 py-3.5">
                <span className="font-mono text-sm leading-6 text-ink-soft">{r.n}</span>
                <span className="min-w-0">
                  <span className="block truncate text-white">{messages[r.n - 1]}</span>
                  <span className="block text-sm text-ink-soft">{r.why}</span>
                </span>
                <span className="text-right text-sm font-bold" style={{ color: ruleOnlyLow(r) ? "var(--color-ink-soft)" : VERDICT[r.verdict].pen }}>{ruleOnlyLow(r) ? "Not flagged" : VERDICT[r.verdict].stamp}<span className="block font-mono text-xs font-normal text-ink-soft">{r.risk}/100</span></span>
              </li>
            ))}
            {!rows.length && <li className="py-10 text-ink-soft">Each message gets a verdict, a score and the reason. This part runs in your browser.</li>}
          </ol>
          {live && (
            <div className="card result-in mt-6 p-5 sm:p-7">
              <h3 className="text-white">{live.briefing.headline}</h3>
              <p className="mt-2 text-ink-soft">{live.briefing.pattern}</p>
              <div className="mt-5 rounded-2xl border hairline bg-white/[0.03] p-4">
                <p className="whitespace-pre-wrap leading-relaxed">{live.briefing.tellTeam}</p>
                <div className="mt-4 flex flex-wrap gap-3">
                  <CopyButton text={live.briefing.tellTeam} label="Copy the warning" />
                  <a className="btn-ghost inline-flex min-h-11 items-center rounded-xl px-4 py-2 text-[0.95rem] font-semibold" target="_blank" rel="noreferrer" href={`https://wa.me/?text=${encodeURIComponent(live.briefing.tellTeam)}`}>Send on WhatsApp</a>
                </div>
              </div>
              <h4 className="mt-6 font-semibold text-white">For you to do</h4>
              <ul className="mt-2 space-y-2">{live.briefing.doNow.map((d) => <li key={d} className="flex gap-3"><span className="text-green" aria-hidden>✓</span><span>{d}</span></li>)}</ul>
              <p className="mt-5 text-sm text-ink-soft">Written by Claude ({live.model}). Check it before you forward it.</p>
            </div>
          )}
        </section>
      </div>
    </>
  );
}

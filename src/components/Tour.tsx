"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";

const KEY = "decodr-tour-seen";
const STEP_MS = 3000;

const STEPS = [
  {
    mode: "text" as const,
    tag: "1 · Message",
    title: "Got a strange SMS or WhatsApp?",
    body: "Paste it. Red flags light up as you type, then DECODR shows every trick and what to do.",
    demo: (
      <p className="text-[0.95rem] leading-relaxed text-ink">
        Your SBI account will be <mark className="pen-mark live bg-transparent text-inherit">BLOCKED today</mark>. Share the{" "}
        <mark className="pen-mark live bg-transparent text-inherit">OTP</mark> to update{" "}
        <mark className="pen-mark live bg-transparent text-inherit">KYC</mark>.
      </p>
    ),
  },
  {
    mode: "voice" as const,
    tag: "2 · Voice clone",
    title: "A call from “your son” asking for money?",
    body: "Record it on speaker or upload the voice note. AI-cloned voices use the same tricks, and DECODR catches them.",
    demo: (
      <div>
        <div className="flex h-8 items-end gap-[3px]" aria-hidden>
          {Array.from({ length: 26 }, (_, i) => <span key={i} className="w-1 animate-pulse rounded-full bg-teal" style={{ height: `${20 + ((i * 37) % 80)}%` }} />)}
        </div>
        <p className="mt-2 text-[0.95rem] text-ink">“Papa, it&apos;s me… <mark className="pen-mark live bg-transparent text-inherit">don&apos;t tell Mummy</mark>, send money fast.”</p>
      </div>
    ),
  },
];

// First-visit guide: two features, ~3 s each, skippable. Shown once per browser.
export function Tour() {
  const [step, setStep] = useState(-1);
  const skipRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    try { if (!localStorage.getItem(KEY)) setStep(0); } catch {}
  }, []);

  const close = () => { try { localStorage.setItem(KEY, "1"); } catch {} setStep(-1); };

  useEffect(() => {
    if (step < 0) return;
    skipRef.current?.focus();
    const t = setTimeout(() => (step + 1 < STEPS.length ? setStep(step + 1) : close()), STEP_MS);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && close();
    addEventListener("keydown", esc);
    return () => { clearTimeout(t); removeEventListener("keydown", esc); };
  }, [step]);

  if (step < 0) return null;
  const s = STEPS[step];

  function tryIt() {
    close();
    dispatchEvent(new CustomEvent("decodr-mode", { detail: s.mode }));
    document.getElementById("check")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-end bg-black/70 p-4 backdrop-blur-sm sm:place-items-center" role="dialog" aria-modal="true" aria-labelledby="tour-title">
      <div key={step} className="card result-in w-full max-w-md overflow-hidden p-0">
        <div className="h-1 bg-white/10">
          <div className="tour-bar h-full bg-teal" style={{ "--ms": `${STEP_MS}ms` } as CSSProperties} />
        </div>
        <div className="p-6">
          <div className="flex items-center justify-between">
            <p className="claim-stamp">{s.tag}</p>
            <button ref={skipRef} onClick={close} className="rounded-lg px-3 py-1.5 text-sm font-semibold text-ink-soft hover:bg-white/[0.06] hover:text-white">Skip</button>
          </div>
          <h2 id="tour-title" className="mt-4 text-2xl text-white">{s.title}</h2>
          <p className="mt-2 text-ink-soft">{s.body}</p>
          <div className="bubble mt-5 w-fit max-w-full bg-chat px-4 py-3" style={{ "--bubble-bg": "var(--color-chat)" } as CSSProperties}>{s.demo}</div>
          <div className="mt-6 flex items-center justify-between gap-3">
            <div className="flex gap-1.5" aria-label={`Step ${step + 1} of ${STEPS.length}`}>
              {STEPS.map((_, i) => <span key={i} className={`h-1.5 rounded-full transition-all ${i === step ? "w-6 bg-teal" : "w-1.5 bg-white/25"}`} />)}
            </div>
            <button onClick={tryIt} className="btn-primary rounded-xl px-5 py-2.5">Try it now</button>
          </div>
        </div>
      </div>
    </div>
  );
}

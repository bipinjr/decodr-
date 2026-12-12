"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

const STEP_MS = 4500;

// Coach marks: each step spotlights a real control on the checker, with a tooltip beside it.
export const CHECKER_STEPS = [
  { target: "samples", title: "Try a real scam in one tap", body: "These are messages people in India actually receive. Tap one and watch DECODR take it apart." },
  { target: "input", title: "Or paste your own message", body: "Red flags light up as you type. Press Decode for the verdict, the tricks used and what to do next." },
  { target: "modes", title: "Got a call, not a text?", body: "Voice catches cloned-voice calls from “relatives”. Screenshot reads text straight from an image." },
  { target: "lang", title: "Answers in 15 Indian languages", body: "Pick the language you read best: Hindi, Tamil, Bengali, Hinglish and more." },
];

// The app opens on /share: walk through what a phone user does there.
export const APP_STEPS = [
  { target: "copy", title: "Copied a link or message?", body: "Tap here and DECODR checks whatever is on your clipboard: links, QR text or a whole SMS." },
  { target: "demos", title: "See it catch a scam", body: "No suspicious message handy? These demos show a real redirect trap and a fake electricity-cut SMS." },
  { target: "more", title: "More ways to stay safe", body: "Paste a message, watch the live Scam Radar, or get the browser extension. Tip: share a screenshot from your gallery straight to DECODR." },
];

type Step = { target: string; title: string; body: string };
type Box = { top: number; left: number; width: number; height: number };

export function Tour({ steps = CHECKER_STEPS, storageKey = "decodr-tour-v2" }: { steps?: Step[]; storageKey?: string }) {
  const STEPS = steps, KEY = storageKey;
  const [step, setStep] = useState(-1);
  const [box, setBox] = useState<Box | null>(null);
  const [paused, setPaused] = useState(false);
  const nextRef = useRef<HTMLButtonElement>(null);

  const close = useCallback(() => { try { localStorage.setItem(KEY, "1"); } catch {} setStep(-1); }, [KEY]);
  const go = useCallback((n: number) => (n >= STEPS.length ? close() : setStep(Math.max(0, n))), [close, STEPS.length]);

  // Start once, shortly after the first visit loads.
  useEffect(() => {
    try { if (localStorage.getItem(KEY)) return; } catch { return; }
    const t = setTimeout(() => setStep(0), 900);
    return () => clearTimeout(t);
  }, [KEY]);

  // Bring the target into view and track where it is.
  useLayoutEffect(() => {
    if (step < 0) return;
    const el = document.querySelector<HTMLElement>(`[data-tour="${STEPS[step].target}"]`);
    // Opened with something shared (no home screen to show): wait for a plain visit instead of marking the tour seen.
    if (!el) { if (step === 0) setStep(-1); else go(step + 1); return; }
    // Park the target near the top so the tooltip fits underneath, even on a phone.
    const center = () => scrollBy({ top: el.getBoundingClientRect().top - 90, behavior: "instant" as ScrollBehavior });
    center();
    const measure = () => { const r = el.getBoundingClientRect(); setBox({ top: r.top, left: r.left, width: r.width, height: r.height }); };
    measure();
    // The browser may restore an old scroll position just after load: re-centre if the target got pushed off screen.
    const fix = setTimeout(() => { const r = el.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) { center(); measure(); } }, 400);
    addEventListener("resize", measure);
    addEventListener("scroll", measure, { passive: true });
    nextRef.current?.focus({ preventScroll: true });
    return () => { clearTimeout(fix); removeEventListener("resize", measure); removeEventListener("scroll", measure); };
  }, [step, go, STEPS]);

  // Auto-advance, paused while the pointer is on the tooltip; arrow keys and Esc work too.
  useEffect(() => {
    if (step < 0) return;
    const t = paused ? undefined : setTimeout(() => go(step + 1), STEP_MS);
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      else if (e.key === "ArrowRight") go(step + 1);
      else if (e.key === "ArrowLeft") go(step - 1);
    };
    addEventListener("keydown", key);
    return () => { clearTimeout(t); removeEventListener("keydown", key); };
  }, [step, paused, go, close]);

  if (step < 0 || !box) return null;
  const s = STEPS[step];
  const pad = 8;
  const below = box.top + box.height + 290 < innerHeight; // 290 ≈ tooltip height + gap on a phone
  const tipW = Math.min(340, innerWidth - 24);
  const tipLeft = Math.min(Math.max(12, box.left + box.width / 2 - tipW / 2), innerWidth - tipW - 12);

  // Portal to <body>: the page-transition wrapper has a transform, which would pin "fixed" to the page, not the screen.
  return createPortal(
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-labelledby="tour-title">
      {/* Tapping the dimmed page moves on: a tap meant for a card that just auto-advanced must not quit the tour. */}
      <div className="absolute inset-0" onClick={() => go(step + 1)} />
      <div
        className="coach-spot pointer-events-none absolute rounded-2xl"
        style={{ top: box.top - pad, left: box.left - pad, width: box.width + pad * 2, height: box.height + pad * 2 }}
      />
      <div
        key={step}
        onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
        className="card result-in absolute overflow-hidden p-0 shadow-2xl"
        style={{ width: tipW, left: tipLeft, ...(below ? { top: box.top + box.height + pad + 14 } : { bottom: innerHeight - box.top + pad + 14 }) }}
      >
        <div className="h-1 bg-white/10"><div className={`tour-bar h-full bg-teal ${paused ? "[animation-play-state:paused]" : ""}`} style={{ ["--ms" as string]: `${STEP_MS}ms` }} /></div>
        <div className="p-5">
          <p className="font-mono text-xs uppercase tracking-[0.14em] text-teal">Step {step + 1} of {STEPS.length}</p>
          <h2 id="tour-title" className="mt-2 text-xl! text-white">{s.title}</h2>
          <p className="mt-2 text-[0.95rem] text-ink-soft">{s.body}</p>
          <div className="mt-5 flex items-center gap-2">
            <button onClick={close} className="mr-auto rounded-lg px-2 py-2 text-sm font-semibold text-ink-soft hover:text-white">Skip tour</button>
            {step > 0 && <button onClick={() => go(step - 1)} className="btn-ghost rounded-lg px-4 py-2 text-sm">Back</button>}
            <button ref={nextRef} onClick={() => go(step + 1)} className="btn-primary rounded-lg px-4 py-2 text-sm">{step + 1 === STEPS.length ? "Got it" : "Next"}</button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}

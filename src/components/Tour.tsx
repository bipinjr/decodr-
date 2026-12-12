"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

const STEP_MS = 5000;

// Live demos: while a step is spotlit, the real control is used in front of the user. Each returns its own cleanup.
type Demo = (el: HTMLElement) => () => void;
const wait = (ms: number, fn: () => void) => { const t = setTimeout(fn, ms); return () => clearTimeout(t); };
// A tap ripple walking across the buttons inside the spotlight.
const tapCycle = (sel: string, every = 900): Demo => (el) => {
  const items = [...el.querySelectorAll<HTMLElement>(sel)];
  let i = 0;
  const tap = () => { items.forEach((b) => b.classList.remove("tour-tap")); const b = items[i++ % items.length]; void b?.offsetWidth; b?.classList.add("tour-tap"); };
  tap(); const t = setInterval(tap, every);
  return () => { clearInterval(t); items.forEach((b) => b.classList.remove("tour-tap")); };
};
// Types into a React-controlled field, so the live red flags light up exactly as if the user typed.
const typeDemo = (text: string): Demo => (el) => {
  const box = el.querySelector("textarea");
  if (!box) return () => {};
  const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!;
  let n = 0;
  const t = setInterval(() => { n = Math.min(text.length, n + 3); set.call(box, text.slice(0, n)); box.dispatchEvent(new Event("input", { bubbles: true })); if (n >= text.length) clearInterval(t); }, 40);
  return () => clearInterval(t);
};
// Clicks through tabs one by one and ends back on the first.
const clickThrough = (sel: string, every = 1300): Demo => (el) => {
  const tabs = [...el.querySelectorAll<HTMLElement>(sel)];
  const stops = [...tabs.slice(1), tabs[0]].map((b, i) => wait(700 + i * every, () => { b.click(); b.classList.remove("tour-tap"); void b.offsetWidth; b.classList.add("tour-tap"); }));
  return () => { stops.forEach((s) => s()); tabs[0]?.click(); tabs.forEach((b) => b.classList.remove("tour-tap")); };
};
// Flips the language picker through a few languages, then puts it back.
const langDemo: Demo = (el) => {
  const sel = el.querySelector("select");
  if (!sel) return () => {};
  const orig = sel.value, set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")!.set!;
  const pick = (v: string) => { set.call(sel, v); sel.dispatchEvent(new Event("change", { bubbles: true })); sel.classList.remove("tour-tap"); void sel.offsetWidth; sel.classList.add("tour-tap"); };
  const stops = ["Hindi", "Tamil", "Bengali"].map((v, i) => wait(600 + i * 1200, () => pick(v)));
  return () => { stops.forEach((s) => s()); pick(orig); sel.classList.remove("tour-tap"); };
};

type Step = { target: string; title: string; body: string; demo?: Demo; ms?: number; cta?: { label: string; click: string } };

// Coach marks: each step spotlights a real control on the checker and shows it working.
export const CHECKER_STEPS: Step[] = [
  { target: "samples", title: "Try a real scam in one tap", body: "These are messages people in India actually receive. One tap and DECODR takes it apart.", demo: tapCycle("button") },
  { target: "input", title: "Or paste your own message", body: "Watch: red flags light up while the message is typed. Decode gives the verdict, the tricks used and what to do.", demo: typeDemo("URGENT: Your SBI account will be BLOCKED today. Update KYC now: http://sbi-kyc-update.xyz or call 9876543210"), ms: 6500 },
  { target: "modes", title: "Got a call, not a text?", body: "Voice catches cloned-voice calls from “relatives”. Screenshot reads text straight from an image.", demo: clickThrough("[role=tab]") },
  { target: "lang", title: "Answers in 15 Indian languages", body: "Hindi, Tamil, Bengali, Hinglish and more: the verdict comes back in the language you read best.", demo: langDemo,
    cta: { label: "Decode the demo now", click: '[data-tour="input"] button[type="submit"], [data-tour="input"] button' } },
];

// The app opens on /share: walk through what a phone user does there.
export const APP_STEPS: Step[] = [
  { target: "copy", title: "Copied a link or message?", body: "One tap and DECODR checks whatever is on your clipboard: links, QR text or a whole SMS.", demo: tapCycle("*", 1400) },
  { target: "more", title: "More ways to stay safe", body: "Paste a message, watch the live Scam Radar, or get the browser extension. Tip: share a gallery screenshot straight to DECODR.", demo: tapCycle("a") },
  { target: "demos", title: "See it catch a scam", body: "No suspicious message handy? Watch DECODR take apart a real redirect trap or a fake electricity-cut SMS.", demo: tapCycle("button"),
    cta: { label: "Watch it catch one", click: '[data-tour="demos"] button:last-child' } },
];

type Box = { top: number; left: number; width: number; height: number };

export function Tour({ steps = CHECKER_STEPS, storageKey = "decodr-tour-v2" }: { steps?: Step[]; storageKey?: string }) {
  const STEPS = steps, KEY = storageKey;
  const [step, setStep] = useState(-1);
  const [box, setBox] = useState<Box | null>(null);
  const [paused, setPaused] = useState(false);
  const [left, setLeft] = useState(STEP_MS);
  const nextRef = useRef<HTMLButtonElement>(null);

  const close = useCallback(() => { try { localStorage.setItem(KEY, "1"); } catch {} setStep(-1); }, [KEY]);
  // Step and its countdown change together, so the timer never sees the old step's zero.
  const go = useCallback((n: number) => {
    if (n >= STEPS.length) return close();
    const i = Math.max(0, n);
    setStep(i); setLeft(STEPS[i].ms ?? STEP_MS);
  }, [close, STEPS]);

  // Start once, shortly after the first visit loads.
  useEffect(() => {
    try { if (localStorage.getItem(KEY)) return; } catch { return; }
    const t = setTimeout(() => go(0), 900);
    return () => clearTimeout(t);
  }, [KEY, go]);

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

  // The live demo for this step runs while it is spotlit.
  useEffect(() => {
    if (step < 0) return;
    const el = document.querySelector<HTMLElement>(`[data-tour="${STEPS[step].target}"]`);
    const demo = el && STEPS[step].demo;
    if (!demo || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let stop = () => {};
    const t = setTimeout(() => { stop = demo(el); }, 450); // let the spotlight land first
    return () => { clearTimeout(t); stop(); };
  }, [step, STEPS]);

  // Countdown to the next step (shown on the card), paused while the pointer is on it; arrow keys and Esc work too.
  useEffect(() => {
    if (step < 0 || paused) return;
    if (left <= 0) { go(step + 1); return; }
    const t = setTimeout(() => setLeft((l) => l - 100), 100);
    return () => clearTimeout(t);
  }, [step, paused, left, go]);
  useEffect(() => {
    if (step < 0) return;
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      else if (e.key === "ArrowRight") go(step + 1);
      else if (e.key === "ArrowLeft") go(step - 1);
    };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, [step, go, close]);

  if (step < 0 || !box) return null;
  const s = STEPS[step];
  const total = s.ms ?? STEP_MS, secs = Math.ceil(left / 1000);
  const runCta = () => { const sel = s.cta?.click; close(); if (sel) setTimeout(() => document.querySelector<HTMLElement>(sel)?.click(), 50); };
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
        onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onClick={(e) => e.stopPropagation()}
        className="card result-in absolute overflow-hidden p-0 shadow-2xl"
        style={{ width: tipW, left: tipLeft, ...(below ? { top: box.top + box.height + pad + 14 } : { bottom: innerHeight - box.top + pad + 14 }) }}
      >
        <div className="h-1 bg-white/10"><div className="h-full bg-teal transition-[width] duration-100 ease-linear" style={{ width: `${100 - (left / total) * 100}%` }} /></div>
        <div className="p-5">
          <div className="flex items-center justify-between font-mono text-xs uppercase tracking-[0.14em]">
            <span className="text-teal">Step {step + 1} of {STEPS.length}</span>
            <span className="flex items-center gap-1.5 text-ink-soft" aria-live="off">
              <svg viewBox="0 0 20 20" className="h-4 w-4 -rotate-90" aria-hidden><circle cx="10" cy="10" r="8" fill="none" stroke="rgb(255 255 255 / .15)" strokeWidth="2.5" /><circle cx="10" cy="10" r="8" fill="none" stroke="var(--red)" strokeWidth="2.5" strokeDasharray="50.3" strokeDashoffset={50.3 * (1 - left / total)} /></svg>
              {paused ? "Paused" : step + 1 === STEPS.length ? `Ends in ${secs}s` : `Next in ${secs}s`}
            </span>
          </div>
          <h2 id="tour-title" className="mt-2 text-xl! text-white">{s.title}</h2>
          <p className="mt-2 text-[0.95rem] text-ink-soft">{s.body}</p>
          <div className="mt-5 flex items-center gap-2">
            <button onClick={close} className="mr-auto rounded-lg px-2 py-2 text-sm font-semibold text-ink-soft hover:text-white">Skip tour</button>
            {step > 0 && <button onClick={() => go(step - 1)} className="btn-ghost rounded-lg px-4 py-2 text-sm">Back</button>}
            {s.cta
              ? <button ref={nextRef} onClick={runCta} className="btn-primary rounded-lg px-4 py-2 text-sm">{s.cta.label}</button>
              : <button ref={nextRef} onClick={() => go(step + 1)} className="btn-primary rounded-lg px-4 py-2 text-sm">Next</button>}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}

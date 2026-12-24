"use client";

import { useEffect, useRef, useState } from "react";

// The label rolls over to "Copied" in place, so the button itself confirms it worked.
export function CopyButton({ text, label = "Copy", className = "" }: { text: string; label?: string; className?: string }) {
  const [state, setState] = useState<"idle" | "done" | "failed">("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  async function copy() {
    try { await navigator.clipboard.writeText(text); setState("done"); } catch { setState("failed"); }
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setState("idle"), 1800);
  }
  return (
    <button type="button" onClick={copy} className={`btn-ghost min-h-11 rounded-xl px-4 py-2 text-[0.95rem] font-semibold ${className}`}>
      <span className="swap" data-on={state !== "idle"}>
        <span aria-hidden={state !== "idle"}>{label}</span>
        <span aria-live="polite">{state === "done" ? "Copied ✓" : state === "failed" ? "Select and copy it" : ""}</span>
      </span>
    </button>
  );
}

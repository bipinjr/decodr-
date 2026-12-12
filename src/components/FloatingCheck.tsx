"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

// Once the checker is scrolled past, keep the main action one tap away.
export function FloatingCheck() {
  const [show, setShow] = useState(false);
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
    const el = document.getElementById("check");
    if (!el) return;
    const on = () => setShow(el.getBoundingClientRect().bottom < 0);
    on();
    addEventListener("scroll", on, { passive: true });
    return () => removeEventListener("scroll", on);
  }, []);
  if (!mounted) return null;
  // Portal to <body>: the page-transition wrapper's transform would pin "fixed" to the page.
  return createPortal(
    <a
      href="#check"
      aria-hidden={!show}
      tabIndex={show ? 0 : -1}
      className={`btn-primary fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 rounded-full px-5 py-3.5 font-semibold transition-all duration-300 ${show ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-6 opacity-0"}`}
    >
      <span aria-hidden>⚑</span> Check a message
    </a>,
    document.body,
  );
}

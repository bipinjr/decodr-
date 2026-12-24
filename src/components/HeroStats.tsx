"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { RadarSummary } from "@/lib/radar";

// Live numbers from the Scam Radar, so the first screen shows the tool is in use.
export function HeroStats() {
  const [s, setS] = useState<RadarSummary | null>(null);
  useEffect(() => {
    fetch("/api/radar").then((r) => (r.ok ? r.json() : null)).then((j) => j && setS(j.summary)).catch(() => {});
  }, []);

  // Nothing reported yet (a new site, or no database): show what DECODR covers, not a row of zeros.
  const items = s?.total === 0
    ? [{ n: "149k+", l: "phishing sites the extension blocks" }, { n: "5", l: "ways to check: text, voice, picture, link, QR" }, { n: "15", l: "Indian languages" }]
    : [
        { n: s ? String(s.total) : "…", l: "scams reported, last 14 days" },
        { n: s ? `${s.avg_risk}/100` : "…", l: "average risk score" },
        { n: "15", l: "Indian languages" },
      ];
  return (
    <Link href="/radar" className="mt-9 grid max-w-xl grid-cols-3 overflow-hidden rounded-2xl border hairline bg-white/[0.03] transition-colors hover:border-red/40">
      {items.map((x) => (
        <span key={x.l} className="border-l hairline px-4 py-3 first:border-l-0">
          <span className="block font-mono text-2xl font-semibold text-white">{x.n}</span>
          <span className="mt-1 block text-xs leading-snug text-ink-soft">{x.l}</span>
        </span>
      ))}
    </Link>
  );
}

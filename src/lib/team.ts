// Team inbox helpers, shared by the page (instant, in the browser) and the server.
import { detectSignals, ruleScore } from "./signals.ts";

export const MAX_MESSAGES = 25;
export const MAX_EACH = 1000;

// One message per blank-line block; if nothing is separated by blank lines, one per line.
export function splitMessages(raw: string): string[] {
  const blocks = raw.replace(/\r/g, "").split(/\n\s*\n+/).map((s) => s.trim()).filter(Boolean);
  const parts = blocks.length > 1 ? blocks : raw.split("\n").map((s) => s.trim()).filter(Boolean);
  return parts.filter((s) => s.length >= 5).map((s) => s.slice(0, MAX_EACH));
}

export type Verdict = "scam" | "suspicious" | "likely_safe";
export type Row = { n: number; verdict: Verdict; risk: number; why: string };
export type Briefing = { headline: string; pattern: string; tellTeam: string; doNow: string[] };
export type TeamReport = { rows: Row[]; briefing: Briefing; model: string };

export const verdictOf = (risk: number): Verdict => (risk >= 65 ? "scam" : risk >= 35 ? "suspicious" : "likely_safe");

export function ruleRow(text: string, n: number): Row {
  const s = detectSignals(text), risk = ruleScore(s);
  return { n, risk, verdict: verdictOf(risk), why: s.length ? s.slice(0, 3).map((x) => x.label).join(" · ") : "No red-flag words or links" };
}

// Same rule as the single check: the rule engine can raise the AI's score, never lower it.
export const blend = (ai: number, rules: number) => Math.max(ai, Math.round(ai * 0.7 + rules * 0.3));

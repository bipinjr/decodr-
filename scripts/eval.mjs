// Accuracy test: runs every labelled message in scripts/eval-set.json through /api/analyze and
// writes per-case results to src/data/eval-results.json (shown on the /accuracy page).
// "scam" and "suspicious" verdicts count as flagged. Nothing is saved to the Radar (save:false).
// node scripts/eval.mjs [baseUrl]
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";

const BASE = (process.argv[2] || "http://localhost:3000").replace(/\/$/, "");
const set = JSON.parse(readFileSync("scripts/eval-set.json", "utf8"));
const GAP_MS = 2100; // stays under the API's 30-per-minute limit
const results = [];

for (const c of set) {
  const t = Date.now();
  let j = {};
  for (let tries = 0; tries < 3; tries++) {
    const r = await fetch(BASE + "/api/analyze", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ text: c.text, language: "English", save: false }),
    });
    j = await r.json().catch(() => ({}));
    if (r.ok) break;
    await new Promise((res) => setTimeout(res, 5000));
  }
  const flagged = j.verdict === "scam" || j.verdict === "suspicious";
  const correct = c.label === "scam" ? flagged : j.verdict === "likely_safe";
  results.push({ id: c.id, label: c.label, lang: c.lang, type: c.type, text: c.text, verdict: j.verdict ?? "error", risk: j.risk ?? null,
    model: j.model ?? "rules only", correct, ms: Date.now() - t });
  console.log(`${correct ? "RIGHT" : "WRONG"}  ${c.id}  ${c.label.padEnd(4)} -> ${String(j.verdict).padEnd(11)} ${String(j.risk).padStart(3)}  ${c.type}`);
  await new Promise((res) => setTimeout(res, GAP_MS));
}

const n = (f) => results.filter(f).length;
const tp = n((r) => r.label === "scam" && r.correct), fn = n((r) => r.label === "scam" && !r.correct);
const tn = n((r) => r.label === "safe" && r.correct), fp = n((r) => r.label === "safe" && !r.correct);
const summary = {
  ranAt: new Date().toISOString(), total: results.length, correct: tp + tn,
  accuracy: +((tp + tn) / results.length * 100).toFixed(1),
  scamsCaught: tp, scamsMissed: fn, safeCorrect: tn, falseAlarms: fp,
  precision: +(tp / Math.max(1, tp + fp) * 100).toFixed(1), recall: +(tp / Math.max(1, tp + fn) * 100).toFixed(1),
};
mkdirSync("src/data", { recursive: true });
writeFileSync("src/data/eval-results.json", JSON.stringify({ summary, results }, null, 2) + "\n");
console.log(`\nAccuracy ${summary.accuracy}% (${summary.correct}/${summary.total}) | scams caught ${tp}/${tp + fn} | false alarms ${fp}/${tn + fp}`);

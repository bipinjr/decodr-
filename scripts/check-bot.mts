// Self-check for the bot helpers. Run: node --experimental-strip-types scripts/check-bot.mts
import assert from "node:assert/strict";
import { formatReply, secretOk } from "../src/lib/bot-core.ts";

// Telegram secret: closed when unset, exact match only.
assert.ok(!secretOk("anything", undefined), "open webhook when no secret is configured");
assert.ok(!secretOk(null, "s3cret"));
assert.ok(!secretOk("s3cres", "s3cret"));
assert.ok(secretOk("s3cret", "s3cret"));

// Reply text: verdict first, capped for one chat bubble.
const reply = formatReply({
  verdict: "scam", risk: 94, scamType: "Fake KYC", summary: "This is a fake bank message.", whatTheyWant: "Your OTP",
  tactics: [{ name: "Fake deadline", quote: "BLOCKED today", explanation: "Rushes you." }],
  safeActions: ["Do not click the link.", "Call 1930."], lesson: "Banks never ask for an OTP.".repeat(100),
  signals: [], ruleScore: 80, aiScore: 94, model: "x",
});
assert.ok(reply.startsWith("🚨 SCAM · risk 94/100"));
assert.ok(reply.includes("1. Fake deadline") && reply.includes("• Call 1930."));
assert.ok(reply.length <= 1500);
console.log("bot checks passed");

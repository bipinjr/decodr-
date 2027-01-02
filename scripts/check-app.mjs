// End-to-end check of Claude, Stripe and the fallbacks against local stand-ins (scripts/fake-services.mjs).
// Build first (npx next build), then: node scripts/check-app.mjs
import { spawn } from "node:child_process";
import assert from "node:assert/strict";
import { fakeClaude, fakeStripe } from "./fake-services.mjs";

const PORT = 3111, BASE = `http://localhost:${PORT}`;
const stripe = fakeStripe(3112), claude = fakeClaude(3113);
const SCAM = "Dear customer your SBI account will be blocked today. Update PAN at http://sbi-kyc-update.xyz now";
let ip = 0, passed = 0;
const call = (path, body, headers = {}) => fetch(BASE + path, { method: body === undefined ? "GET" : "POST", redirect: "manual", headers: { "content-type": "application/json", "x-forwarded-for": `10.0.0.${++ip % 250}`, ...headers }, body: body === undefined ? undefined : JSON.stringify(body) });
const test = async (name, f) => { await f(); passed++; console.log("PASS ", name); };

async function run(env, tests) {
  const clean = { ...process.env }; for (const k of ["ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN", "GROQ_API_KEY", "STRIPE_SECRET_KEY", "SUPABASE_URL", "SUPABASE_KEY"]) delete clean[k];
  const app = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(PORT)], { env: { ...clean, STRIPE_API_BASE: "http://127.0.0.1:3112", ANTHROPIC_BASE_URL: "http://127.0.0.1:3113", ...env }, stdio: ["ignore", "ignore", process.env.VERBOSE ? "inherit" : "ignore"] });
  try {
    for (let i = 0; ; i++) { try { await fetch(BASE + "/api/plan"); break; } catch { if (i > 60) throw new Error("the app did not start"); await new Promise((r) => setTimeout(r, 250)); } }
    await tests();
  } finally { app.kill(); await new Promise((r) => app.once("exit", r)); }
}

try {
  await run({ ANTHROPIC_API_KEY: "stand-in", CLAUDE_DAILY_MAX: "3" }, async () => {
    await test("the whole site stops calling Claude at its daily limit, and still answers", async () => {
      const before = claude.ctl.calls.length, models = [];
      for (let i = 0; i < 5; i++) models.push((await (await call("/api/analyze", { text: SCAM, save: false })).json()).model);
      assert.equal(claude.ctl.calls.length - before, 3); assert.deepEqual(models.slice(3), [null, null]);
    });
  });

  await run({ ANTHROPIC_API_KEY: "stand-in", STRIPE_SECRET_KEY: "rkcs_test_standin" }, async () => {
    await test("the main check is read by Claude", async () => {
      const a = await (await call("/api/analyze", { text: SCAM, save: false })).json();
      assert.equal(a.model, "claude-opus-5-6"); assert.equal(a.verdict, "scam"); assert.equal(a.tactics[0].principle, "time");
      const sent = claude.ctl.calls.at(-1).body;
      assert.equal(sent.output_config.effort, "low"); assert.equal(sent.fallbacks, "default"); assert.ok(sent.output_config.format.schema);
      assert.ok(!("temperature" in sent) && !("thinking" in sent), "settings this model refuses");
    });
    await test("a screenshot is read by Claude", async () => {
      const r = await fetch(BASE + "/api/read-image", { method: "POST", headers: { "content-type": "image/png" }, body: Buffer.from("89504e470d0a1a0a", "hex") });
      assert.match((await r.json()).text, /copied from the picture/); assert.equal(claude.ctl.calls.at(-1).body.messages[0].content[0].type, "image");
    });
    await test("Claude refuses or is down: the rule engine still answers", async () => {
      for (const mode of ["refusal", "down"]) { claude.ctl.mode = mode; const a = await (await call("/api/analyze", { text: SCAM, save: false })).json(); assert.equal(a.model, null); assert.notEqual(a.verdict, "likely_safe"); }
      claude.ctl.mode = "ok";
    });
    await test("case file: written by Claude", async () => {
      const j = await (await call("/api/casefile", { text: SCAM, scamType: "Fake KYC", answers: { paid: true, amount: "4,999", how: "UPI" } })).json();
      assert.equal(j.model, "claude-opus-5-6"); assert.ok(j.bankMessage); assert.equal(j.evidence.length, 2);
    });
    await test("case file: an invented helpline and website are removed", async () => {
      claude.ctl.mode = "invent"; const j = await (await call("/api/casefile", { text: SCAM, answers: { paid: true } })).json(); claude.ctl.mode = "ok";
      assert.ok(!/90000|quick-refund/.test(j.complaint), j.complaint); assert.match(j.complaint, /check the official number/);
    });
    await test("case file: the fixed form steps in when Claude is down", async () => {
      claude.ctl.mode = "down"; const j = await (await call("/api/casefile", { text: SCAM, answers: { clicked: true } })).json(); claude.ctl.mode = "ok";
      assert.equal(j.model, null); assert.match(j.complaint, /opened the link/);
    });
    await test("one visitor can't run up the Claude bill: after 10 calls in a minute the rules answer", async () => {
      const one = { "x-forwarded-for": "10.9.9.9" }, before = claude.ctl.calls.length, models = [];
      for (let i = 0; i < 13; i++) models.push((await (await call("/api/analyze", { text: SCAM, save: false }, one)).json()).model);
      assert.equal(claude.ctl.calls.length - before, 10); assert.equal(models[9], "claude-opus-5-6"); assert.deepEqual(models.slice(10), [null, null, null]);
    });
    await test("case file: bad input is refused", async () => { for (const b of [{}, { text: "x" }, { text: "y".repeat(5000) }]) assert.equal((await call("/api/casefile", b)).status, 400); });

    const team = { messages: [SCAM, "Your Swiggy order is out for delivery.", "Please pay the new account today"] };
    await test("team report is locked without a plan, and Claude isn't called", async () => {
      const before = claude.ctl.calls.length;
      assert.equal((await call("/api/briefing", team)).status, 402);
      assert.equal((await call("/api/briefing", team, { cookie: "decodr_plan=cus_123.forged" })).status, 402);
      assert.equal(claude.ctl.calls.length, before);
    });
    let cookie = "", customer = "";
    await test("an unpaid or made-up checkout unlocks nothing", async () => {
      const { url } = await (await call("/api/plan/checkout", {})).json(); const sid = url.split("/").pop();
      for (const s of [sid, "cs_test_madeup", "nonsense"]) { const r = await call(`/api/plan/success?session_id=${s}`); assert.match(r.headers.get("location"), /plan=problem/); assert.equal(r.headers.get("set-cookie"), null); }
    });
    await test("a paid checkout turns the plan on", async () => {
      const { url } = await (await call("/api/plan/checkout", {})).json();
      const paid = await fetch(url, { method: "POST", redirect: "manual" });
      const r = await fetch(paid.headers.get("location"), { redirect: "manual" });
      assert.match(r.headers.get("location"), /\/teams\?plan=on$/);
      const set = r.headers.get("set-cookie"); assert.match(set, /HttpOnly/i); assert.match(set, /SameSite=lax/i);
      cookie = set.split(";")[0]; customer = cookie.split("=")[1].split(".")[0];
      assert.equal((await (await call("/api/plan", undefined, { cookie })).json()).on, true);
    });
    await test("team report: one Claude call for the whole batch", async () => {
      const before = claude.ctl.calls.length, j = await (await call("/api/briefing", team, { cookie })).json();
      assert.equal(claude.ctl.calls.length - before, 1); assert.equal(j.rows.length, 3); assert.equal(j.rows[0].verdict, "scam"); assert.ok(j.briefing.tellTeam);
    });
    await test("team report: limits hold", async () => {
      assert.equal((await call("/api/briefing", { messages: Array(26).fill("a message here") }, { cookie })).status, 400);
      assert.equal((await call("/api/briefing", { messages: [] }, { cookie })).status, 400);
    });
    await test("Stripe is asked once a minute, not once a click", async () => {
      const n = () => stripe.db.calls.filter((c) => c === "GET /v1/subscriptions").length, before = n();
      for (let i = 0; i < 5; i++) await call("/api/plan", undefined, { cookie }); assert.equal(n(), before);
    });
    await test("billing page opens, and a cancelled plan locks again", async () => {
      assert.ok((await (await call("/api/plan/portal", {}, { cookie })).json()).url);
      assert.equal((await call("/api/plan/portal", {})).status, 403);
      stripe.db.subs.set(customer, "canceled"); assert.equal((await call("/api/briefing", team, { cookie })).status, 402);
    });
    await test("too many requests are slowed down", async () => {
      let last; for (let i = 0; i < 7; i++) last = await call("/api/casefile", { text: SCAM }, { "x-forwarded-for": "10.9.9.9" }); assert.equal(last.status, 429);
      assert.equal((await call("/api/analyze", { text: SCAM, save: false }, { "x-forwarded-for": "10.9.9.9" })).status, 200, "the free check has its own limit");
    });
  });
  await run({ STRIPE_SECRET_KEY: "sk_live_never" }, async () => {
    await test("a live Stripe key keeps payments off", async () => { assert.equal((await (await call("/api/plan")).json()).payments, false); assert.equal((await call("/api/plan/checkout", {})).status, 503); });
    await test("no keys at all: check and case file still answer", async () => {
      assert.notEqual((await (await call("/api/analyze", { text: SCAM, save: false })).json()).verdict, "likely_safe");
      assert.equal((await (await call("/api/casefile", { text: SCAM, answers: { paid: true } })).json()).model, null);
    });
  });
  console.log(`\nAll ${passed} checks passed (against stand-ins, not the real Stripe or Claude)`);
} catch (e) { console.error("FAIL ", e.message); process.exitCode = 1; }
finally { stripe.close(); claude.close(); }

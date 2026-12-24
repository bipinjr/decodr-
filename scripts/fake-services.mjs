// Local stand-ins for the Stripe and Claude APIs, so the paid flow can be tested with no keys, accounts or money.
// They check the shape of what the app sends. They are not Stripe or Claude: run the real test once before a demo.
import { createServer } from "node:http";
import { randomBytes } from "node:crypto";

const body = (req) => new Promise((ok) => { let s = ""; req.on("data", (d) => (s += d)); req.on("end", () => ok(s)); });
const id = (p) => p + randomBytes(8).toString("hex");

export function fakeStripe(port) {
  const db = { sessions: new Map(), subs: new Map(), configs: [], calls: [], down: false };
  const server = createServer(async (req, res) => {
    const url = new URL(req.url, `http://127.0.0.1:${port}`), f = new URLSearchParams(await body(req));
    const send = (o, status = 200) => { res.writeHead(status, { "content-type": "application/json" }); res.end(JSON.stringify(o)); };
    const fail = (message, status = 400) => send({ error: { type: "invalid_request_error", message } }, status);
    // The hosted checkout page a customer sees, and its Pay button.
    const page = url.pathname.match(/^\/pay\/(\w+)$/);
    if (page) {
      const s = db.sessions.get(page[1]);
      if (req.method === "POST") {
        s.customer ??= id("cus_"); s.status = "complete"; s.payment_status = "paid"; db.subs.set(s.customer, "active");
        res.writeHead(303, { location: s.success_url.replace("{CHECKOUT_SESSION_ID}", s.id) }); return res.end();
      }
      res.writeHead(200, { "content-type": "text/html" });
      return res.end(`<h1>Stand-in checkout (not Stripe)</h1><form method="post"><button>Pay</button></form><a href="${s.cancel_url}">Back</a>`);
    }
    db.calls.push(`${req.method} ${url.pathname}`);
    if (!/_test_/.test(req.headers.authorization ?? "")) return fail("No API key", 401);
    if (db.down) return fail("Stripe is down", 500);
    if (req.method === "POST" && url.pathname === "/v1/checkout/sessions") {
      if (f.get("mode") !== "subscription" || f.get("line_items[0][price_data][currency]") !== "inr" || f.get("line_items[0][price_data][recurring][interval]") !== "month" || !(Number(f.get("line_items[0][price_data][unit_amount]")) > 0)) return fail("bad line item");
      const s = { id: id("cs_test_"), object: "checkout.session", mode: "subscription", status: "open", payment_status: "unpaid", customer: f.get("customer"), metadata: { app: f.get("metadata[app]") }, success_url: f.get("success_url"), cancel_url: f.get("cancel_url") };
      s.url = `http://127.0.0.1:${port}/pay/${s.id}`; db.sessions.set(s.id, s); return send(s);
    }
    const got = url.pathname.match(/^\/v1\/checkout\/sessions\/(\w+)$/);
    if (got) return db.sessions.has(got[1]) ? send(db.sessions.get(got[1])) : fail("No such session", 404);
    if (url.pathname === "/v1/subscriptions") { const st = db.subs.get(url.searchParams.get("customer")); return send({ object: "list", has_more: false, data: st ? [{ id: "sub_1", object: "subscription", status: st }] : [] }); }
    if (url.pathname === "/v1/billing_portal/configurations") {
      if (req.method === "GET") return send({ object: "list", has_more: false, data: db.configs });
      if (f.get("features[subscription_cancel][enabled]") !== "true") return fail("cancelling must be possible");
      const c = { id: id("bpc_"), object: "billing_portal.configuration" }; db.configs.push(c); return send(c);
    }
    if (url.pathname === "/v1/billing_portal/sessions") return f.get("customer") && f.get("configuration") ? send({ id: "bps_1", url: `${f.get("return_url")}?portal=1` }) : fail("customer and configuration needed");
    fail(`not in the stand-in: ${req.method} ${url.pathname}`, 404);
  }).listen(port, "127.0.0.1");
  return { db, close: () => server.close() };
}

export function fakeClaude(port) {
  const ctl = { mode: "ok", calls: [] }; // mode: ok | refusal | down | invent
  const server = createServer(async (req, res) => {
    const b = JSON.parse((await body(req)) || "{}"); ctl.calls.push({ path: req.url, body: b });
    const send = (o, status = 200) => { res.writeHead(status, { "content-type": "application/json" }); res.end(JSON.stringify(o)); };
    if (ctl.mode === "down") return send({ type: "error", error: { type: "api_error", message: "stand-in outage" } }, 500);
    const user = JSON.stringify(b.messages), props = Object.keys(b.output_config?.format?.schema?.properties ?? {});
    let out;
    if (props.includes("complaint")) out = { complaint: `I am reporting a scam message I received on [date]. ${ctl.mode === "invent" ? "For a refund call +91 90000 11111 or visit quick-refund-help.com. " : ""}I have kept the original. [Your name]`, bankMessage: "Please block my UPI and raise a dispute. [Your name]", evidence: ["The original message", "The payment screen"], note: "You did the right thing by stopping to check." };
    else if (props.includes("rows")) out = { rows: [...user.matchAll(/<message n=\\+"(\d+)\\+">/g)].map((m, i) => ({ n: Number(m[1]), risk: i % 2 ? 8 : 92, why: "Stand-in reason for this row." })), headline: "Stand-in: some of these are scams.", pattern: "They ask for money and rush the reader.", tellTeam: "Don't pay from a message. Call the person on the number you already have.", doNow: ["Forward the warning", "Check the vendor by phone"] };
    else if (props.includes("risk")) out = { risk: 93, scamType: "Fake KYC", summary: "This is a stand-in reading of a fake bank message.", whatTheyWant: "Your bank login", tactics: [{ name: "Fake deadline", quote: "blocked today", explanation: "It rushes you.", principle: "time" }], safeActions: ["Don't open the link."], lesson: "Banks don't rush you by SMS." };
    const text = out ? JSON.stringify(out) : "Stand-in text copied from the picture";
    send({ id: "msg_1", type: "message", role: "assistant", model: b.model, stop_reason: ctl.mode === "refusal" ? "refusal" : "end_turn", stop_details: null, content: ctl.mode === "refusal" ? [] : [{ type: "thinking", thinking: "", signature: "x" }, { type: "text", text }], usage: { input_tokens: 1, output_tokens: 1 } });
  }).listen(port, "127.0.0.1");
  return { ctl, close: () => server.close() };
}

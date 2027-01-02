// Per-IP request cap for the routes that spend Groq quota or open outside links.
// shortcut: counts live in this server instance's memory (reset on restart, not shared across serverless instances); move to Upstash/Supabase if abuse shows up.
const hits = new Map<string, { n: number; reset: number }>();

export function limited(req: Request, max = 30, windowMs = 60_000, bucket = ""): Response | null {
  const ip = bucket + (req.headers.get("x-forwarded-for")?.split(",")[0].trim() || req.headers.get("x-real-ip") || "local");
  const now = Date.now();
  const h = hits.get(ip);
  if (!h || now > h.reset) {
    if (hits.size > 5000) hits.clear(); // bound memory
    hits.set(ip, { n: 1, reset: now + windowMs });
    return null;
  }
  if (++h.n <= max) return null;
  return Response.json(
    { error: "Too many checks in a minute. Wait a moment and try again." },
    { status: 429, headers: { "retry-after": String(Math.ceil((h.reset - now) / 1000)) } },
  );
}

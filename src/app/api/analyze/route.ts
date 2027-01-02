import { limited } from "@/lib/ratelimit";
import { visitorMayUseClaude } from "@/lib/budget";
import { checkText, MAX_CHARS } from "@/lib/check";
import { LANGUAGES } from "@/lib/shared";
import { recordCheck } from "@/lib/radar";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(req: Request) {
  const slow = limited(req);
  if (slow) return slow;
  let body: { text?: unknown; language?: unknown; channel?: unknown; save?: unknown };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const text = typeof body.text === "string" ? body.text.trim() : "";
  const language =
    typeof body.language === "string" && LANGUAGES.includes(body.language) ? body.language : "English";

  if (text.length < 5) return Response.json({ error: "Paste a message to analyze." }, { status: 400 });
  if (text.length > MAX_CHARS)
    return Response.json({ error: `Message too long (max ${MAX_CHARS} characters).` }, { status: 400 });

  const a = await checkText(text, language, visitorMayUseClaude(req));
  const channel = typeof body.channel === "string" ? body.channel : "other";
  // save:false lets test runs (scripts/eval.mjs) check messages without adding them to the Radar.
  return Response.json({ ...a, reported: body.save === false ? false : await recordCheck(text, a, channel, language) });
}

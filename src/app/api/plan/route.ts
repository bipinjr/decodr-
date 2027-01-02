import type { NextRequest } from "next/server";
import { claudeOn } from "@/lib/claude";
import { getStripe, hasPlan } from "@/lib/plan";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// What this browser can use: is the plan on, and are payments and Claude set up on this site?
export async function GET(req: NextRequest) {
  let on = false;
  try { on = await hasPlan(req); } catch (e) { console.error("[plan]", (e as Error).message); }
  return Response.json({ on, payments: Boolean(getStripe()), claude: claudeOn() }, { headers: { "cache-control": "no-store" } });
}

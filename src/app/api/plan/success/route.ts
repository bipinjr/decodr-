import { NextResponse, type NextRequest } from "next/server";
import { forgetPlan, getStripe, planCookie } from "@/lib/plan";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Stripe sends people here after checkout. The address alone proves nothing: Stripe is asked whether that checkout was paid.
export async function GET(req: NextRequest) {
  const back = (plan: string) => NextResponse.redirect(new URL(`/teams?plan=${plan}`, req.nextUrl.origin), 303);
  const id = req.nextUrl.searchParams.get("session_id") ?? "";
  const stripe = getStripe();
  if (!stripe || !/^cs_test_\w+$/.test(id)) return back("problem");
  try {
    const s = await stripe.checkout.sessions.retrieve(id);
    const customer = typeof s.customer === "string" ? s.customer : s.customer?.id;
    if (s.status !== "complete" || s.payment_status !== "paid" || s.metadata?.app !== "decodr" || !customer) return back("problem");
    forgetPlan(customer);
    const res = back("on");
    res.cookies.set(planCookie(customer));
    return res;
  } catch (e) {
    console.error("[plan] success:", (e as Error).message);
    return back("problem");
  }
}

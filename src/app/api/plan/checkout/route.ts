import type { NextRequest } from "next/server";
import { limited } from "@/lib/ratelimit";
import { PLAN } from "@/lib/plan-core";
import { customerOf, getStripe } from "@/lib/plan";

export const runtime = "nodejs";

// Opens Stripe's own checkout page, so card details never touch this site.
export async function POST(req: NextRequest) {
  const slow = limited(req, 10, 60_000, "pay:");
  if (slow) return slow;
  const stripe = getStripe();
  if (!stripe) return Response.json({ error: "Payments aren't set up on this site yet." }, { status: 503 });
  const origin = req.nextUrl.origin;
  const customer = customerOf(req);
  try {
    const s = await stripe.checkout.sessions.create({
      mode: "subscription",
      line_items: [{
        quantity: 1,
        price_data: {
          currency: "inr", unit_amount: PLAN.inr * 100, recurring: { interval: "month" },
          product_data: { name: PLAN.name, description: "Claude reads up to 25 messages at once and writes one warning for your team." },
        },
      }],
      ...(customer ? { customer } : {}),
      metadata: { app: "decodr" },
      success_url: `${origin}/api/plan/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/teams?plan=cancelled`,
    });
    return Response.json({ url: s.url });
  } catch (e) {
    console.error("[plan] checkout:", (e as Error).message);
    return Response.json({ error: "Checkout didn't open. Try again in a moment." }, { status: 502 });
  }
}

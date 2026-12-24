import type { NextRequest } from "next/server";
import { limited } from "@/lib/ratelimit";
import { customerOf, forgetPlan, getStripe } from "@/lib/plan";

export const runtime = "nodejs";

// Stripe's own page for invoices, changing the card and cancelling.
export async function POST(req: NextRequest) {
  const slow = limited(req, 10, 60_000, "pay:");
  if (slow) return slow;
  const stripe = getStripe(), customer = customerOf(req);
  if (!stripe || !customer) return Response.json({ error: "There's no plan on this browser." }, { status: 403 });
  try {
    // A new Stripe sandbox has no portal settings, so make them once and reuse them.
    const have = await stripe.billingPortal.configurations.list({ active: true, limit: 1 });
    const configuration = have.data[0]?.id ?? (await stripe.billingPortal.configurations.create({
      features: { invoice_history: { enabled: true }, payment_method_update: { enabled: true }, subscription_cancel: { enabled: true, mode: "immediately" } },
    })).id;
    const s = await stripe.billingPortal.sessions.create({ customer, configuration, return_url: `${req.nextUrl.origin}/teams` });
    forgetPlan(customer);
    return Response.json({ url: s.url });
  } catch (e) {
    console.error("[plan] portal:", (e as Error).message);
    return Response.json({ error: "The billing page didn't open. Try again in a moment." }, { status: 502 });
  }
}

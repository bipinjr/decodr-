// The paid plan. Stripe is the only record of who has paid: there is no copy to fall out of step,
// so a cancelled plan stops here within a minute and no webhook or accounts table is needed.
import Stripe from "stripe";
import type { NextRequest } from "next/server";
import { PLAN, isTestKey, readCustomer, signCustomer } from "./plan-core";

const key = () => process.env.STRIPE_SECRET_KEY?.trim() ?? "";
let client: Stripe | null = null;

export function getStripe(): Stripe | null {
  if (!isTestKey(key())) {
    if (key()) console.error("[plan] STRIPE_SECRET_KEY is not a test key, so payments stay off");
    return null;
  }
  // STRIPE_API_BASE points the tests at a local stand-in (scripts/check-app.mjs).
  const base = process.env.STRIPE_API_BASE ? new URL(process.env.STRIPE_API_BASE) : null;
  return (client ??= new Stripe(key(), { timeout: 15_000, maxNetworkRetries: 1, ...(base ? { host: base.hostname, port: base.port, protocol: "http" as const } : {}) }));
}

export const customerOf = (req: NextRequest) => readCustomer(req.cookies.get(PLAN.cookie)?.value, key());
export const planCookie = (customer: string) => ({
  name: PLAN.cookie, value: signCustomer(customer, key()), httpOnly: true, sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production" && !process.env.STRIPE_API_BASE, path: "/", maxAge: PLAN.days * 86_400,
});

// One Stripe call a minute per customer, not one per click.
const seen = new Map<string, { on: boolean; until: number }>();
const TTL = 60_000;

export async function hasPlan(req: NextRequest): Promise<boolean> {
  const stripe = getStripe(), customer = customerOf(req);
  if (!stripe || !customer) return false;
  const hit = seen.get(customer);
  if (hit && hit.until > Date.now()) return hit.on;
  const subs = await stripe.subscriptions.list({ customer, status: "all", limit: 5 });
  const on = subs.data.some((s) => s.status === "active" || s.status === "trialing");
  if (seen.size > 1000) seen.clear(); // bound memory
  seen.set(customer, { on, until: Date.now() + TTL });
  return on;
}
export const forgetPlan = (customer: string) => seen.delete(customer);

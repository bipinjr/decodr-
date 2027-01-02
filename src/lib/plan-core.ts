// Pure plan helpers (no network): the signed cookie that remembers which Stripe customer this browser is.
import { createHmac, timingSafeEqual } from "node:crypto";

export const PLAN = { name: "DECODR Team", inr: 499, cookie: "decodr_plan", days: 400 } as const;

// Test keys only: sk_test_, rk_test_, and the rkcs_test_ keys of a Stripe sandbox. A live key is refused, so a demo can't take real money.
export const isTestKey = (key = "") => /^[a-z]+_test_\w+$/.test(key.trim());

const mac = (customer: string, secret: string) => createHmac("sha256", `decodr-plan:${secret}`).update(customer).digest("base64url");

export const signCustomer = (customer: string, secret: string) => `${customer}.${mac(customer, secret)}`;

export function readCustomer(cookie: string | undefined, secret: string): string | null {
  const [customer, sig, extra] = (cookie ?? "").split(".");
  if (!/^cus_\w+$/.test(customer) || !sig || extra !== undefined || !secret) return null;
  const a = Buffer.from(sig), b = Buffer.from(mac(customer, secret));
  return a.length === b.length && timingSafeEqual(a, b) ? customer : null;
}

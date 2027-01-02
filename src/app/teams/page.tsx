import type { Metadata } from "next";
import { TeamDesk } from "@/components/TeamDesk";
import { PLAN } from "@/lib/plan-core";

export const metadata: Metadata = {
  title: "For teams",
  description: "Paste the messages your team received. DECODR sorts the scams from the genuine ones and writes one warning to forward.",
};

const FREE = ["Check any single message, link, QR code, screenshot or voice note", "Case file, complaint and bank message after a scam", "Rule check on up to 25 messages at once"];
const PAID = ["Claude reads all 25 messages together", "One plain reason for each verdict", "A warning ready to forward to your team", "Invoices, card changes and cancelling on Stripe's own page"];
const FAQ = [
  { q: "Why isn't the case file a paid feature?", a: "The person who needs it has just lost money. Checking a message and getting help after a scam stay free. Teams that check messages in bulk pay for the service." },
  { q: "What happens to the messages we paste?", a: "The rule check runs in your browser. When you ask for the team report, the messages go to Claude to be read. DECODR doesn't store them, and they don't go on the Scam Radar." },
  { q: "How do you know who has paid?", a: "We ask Stripe, at most once a minute. There's no account to make here. A signed cookie remembers your Stripe customer number on this browser, and cancelling takes effect within a minute." },
];

export default function TeamsPage() {
  return (
    <main className="mx-auto max-w-7xl px-4 pb-8 pt-14 sm:px-6 sm:pt-20">
      <header className="max-w-3xl">
        <h1 className="rise">One scam reaches <em>everyone you work with.</em></h1>
        <p className="rise mt-5 text-lg text-ink-soft" style={{ "--i": 1 } as React.CSSProperties}>
          Paste what your shop, office or housing society received this week. DECODR sorts the scams from the genuine messages, and Claude writes the one warning to send everyone.
        </p>
      </header>
      <div className="mt-12"><TeamDesk price={PLAN.inr} /></div>

      <section className="mt-24 grid gap-10 border-t hairline pt-12 md:grid-cols-2" aria-label="Free and paid">
        <div>
          <h2 className="!text-2xl text-white">Free for everyone</h2>
          <ul className="mt-4 space-y-2.5 text-ink-soft">{FREE.map((t) => <li key={t} className="flex gap-3"><span className="text-green" aria-hidden>✓</span><span>{t}</span></li>)}</ul>
        </div>
        <div>
          <h2 className="!text-2xl text-white">{PLAN.name}, ₹{PLAN.inr} a month</h2>
          <ul className="mt-4 space-y-2.5 text-ink-soft">{PAID.map((t) => <li key={t} className="flex gap-3"><span className="text-green" aria-hidden>✓</span><span>{t}</span></li>)}</ul>
        </div>
      </section>

      <section className="mt-20 max-w-3xl" aria-label="Questions">
        {FAQ.map((f) => (
          <details key={f.q} className="faq border-t hairline py-5">
            <summary className="flex items-center justify-between gap-6 text-lg font-semibold text-white">{f.q}<span className="faq-plus" aria-hidden>+</span></summary>
            <p className="mt-3 text-ink-soft">{f.a}</p>
          </details>
        ))}
      </section>
    </main>
  );
}

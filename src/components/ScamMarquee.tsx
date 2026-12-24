// Two rows of real-world scam lines that slide in opposite directions as you scroll (CSS scroll timeline, no JS).
const ROW_A = [
  "Your SBI account will be BLOCKED today",
  "Inspector Rajesh, Mumbai Cyber Crime",
  "Earn ₹3,000 a day liking videos",
  "Your parcel has 5 passports and MDMA",
  "बिजली कनेक्शन आज रात काट दिया जाएगा",
  "Papa, don't tell Mummy, send money fast",
];
const ROW_B = [
  "Enter your UPI PIN to receive money",
  "KBC lucky draw: you won ₹25 lakh",
  "SEBI expert: double your money in 30 days",
  "Update KYC now: sbi-yono-update.xyz",
  "Buy 5 gift cards urgently. -CEO",
  "Stay on the video call. Tell no one.",
];

function Row({ items, dir }: { items: string[]; dir: "l" | "r" }) {
  return (
    <ul className={`marquee-row marquee-${dir} flex w-max gap-3`}>
      {[...items, ...items].map((t, i) => (
        <li key={i} className="whitespace-nowrap rounded-full border border-red/30 bg-red/[0.06] px-5 py-2.5 text-lg text-white/85">
          <span className="mr-2 text-red" aria-hidden>●</span>{t}
        </li>
      ))}
    </ul>
  );
}

export function ScamMarquee() {
  return (
    <section aria-label="Lines from real scam messages" className="marquee mt-24 space-y-3 overflow-hidden py-4">
      <Row items={ROW_A} dir="l" />
      <Row items={ROW_B} dir="r" />
      <p className="px-4 pt-3 text-center text-sm text-ink-soft">The kind of lines scammers use in India. Got one like these? Paste the whole message above.</p>
    </section>
  );
}

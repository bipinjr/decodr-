// The case file: what to do in the first hour, a complaint to file and a message for the bank.
// Pure helpers (no network), so the urgent steps show at once and still work when the AI is down.
export type Answers = {
  clicked: boolean; shared: boolean; paid: boolean; installed: boolean;
  amount: string; when: string; how: string;
};
export type CaseFile = { complaint: string; bankMessage: string; evidence: string[]; note: string; model: string | null };

export const HOW_PAID = ["UPI", "Bank transfer", "Debit or credit card", "Wallet", "Other"];

const text = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");

export function readAnswers(v: unknown): Answers {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const how = text(o.how, 40);
  return {
    clicked: o.clicked === true, shared: o.shared === true, paid: o.paid === true, installed: o.installed === true,
    amount: text(o.amount, 20).replace(/[^\d.,]/g, ""), when: text(o.when, 60), how: HOW_PAID.includes(how) ? how : "",
  };
}

// Ordered by what stops the loss fastest. Fixed wording on purpose: this part never waits for an AI.
export function firstSteps(a: Answers): string[] {
  const s: string[] = [];
  if (a.paid) s.push("Call 1930 now. The sooner the payment is reported, the better the chance of stopping it.");
  if (a.paid || a.shared) s.push("Call your bank on the number printed on your card or passbook. Ask them to block the card, UPI or net banking that was used.");
  if (a.installed) s.push("Turn on flight mode, then uninstall the app. Change your passwords from a different phone.");
  if (a.shared) s.push("Change the PIN or password you shared. Don't share any new code that arrives, even with someone who says they are the bank.");
  if (a.clicked && !a.shared && !a.installed) s.push("Close the page. If you typed anything into it, treat that detail as shared and change it.");
  s.push("Don't delete the message, the call log or the payment screen. They are your evidence.");
  s.push(a.paid || a.shared ? "File the complaint below at cybercrime.gov.in and keep the acknowledgement number." : "Report the message at cybercrime.gov.in or on Sanchar Saathi.");
  return s;
}

function whatHappened(a: Answers): string {
  const did = [a.clicked && "opened the link", a.installed && "installed the app they sent", a.shared && "shared an OTP, PIN or card detail", a.paid && "sent money"].filter(Boolean) as string[];
  return did.length ? did.join(", ").replace(/, ([^,]*)$/, " and $1") : "did not act on it";
}

const GENERIC = ["Suspicious message", "Likely scam", "No strong scam signals"]; // our own fallback labels, not a kind of scam

// Used when Claude is not available. Every fact is the person's own; anything they didn't say stays a [blank].
export function template(message: string, scamType: string, a: Answers): CaseFile {
  const when = a.when || "[date and time]";
  const money = a.paid ? ` I lost Rs ${a.amount || "[amount]"} by ${a.how || "[how you paid]"}. The transaction reference is [reference number].` : "";
  return {
    complaint:
      `I received a message that I believe is a scam${scamType && !GENERIC.includes(scamType) ? ` (${scamType})` : ""}. When it happened: ${when}. After receiving it I ${whatHappened(a)}.${money}\n\n` +
      `The message said:\n"${message.trim()}"\n\nIt came from [sender's number or ID]. I have kept the original message and can share it. Please register my complaint and take action.\n\n[Your name]\n[Your phone number]`,
    bankMessage: a.paid || a.shared
      ? `I am reporting ${a.paid ? "a payment I was tricked into making" : "that my banking details were shared with a scammer"}. When it happened: ${when}.${a.paid ? ` Amount: Rs ${a.amount || "[amount]"}, by ${a.how || "[how you paid]"}, reference [reference number].` : ""} Please block the affected card, UPI or net banking, raise a dispute, and give me a complaint number in writing.\n\n[Your name]\n[Last 4 digits of the account only]`
      : "",
    evidence: [
      "The original message, with the sender's number or ID visible",
      ...(a.clicked ? ["The link, copied as text (don't open it again)"] : []),
      ...(a.installed ? ["The name of the app and where it was downloaded from"] : []),
      ...(a.paid ? ["The payment screen with the reference number, date and time", "The name, UPI ID or account the money went to"] : []),
      "Your call log for that day, if they phoned you",
    ],
    note: "Filled in from a fixed form, because Claude wasn't available. Check every line before you send it.",
    model: null,
  };
}

// The AI may never hand a victim a new phone number or website: a fake helpline is the next scam.
// Anything that wasn't in the person's own message, or isn't an official channel, is removed.
const OFFICIAL = ["cybercrime.gov.in", "sancharsaathi.gov.in"];
export function removeNewContacts(out: string, source: string): string {
  const digits = source.replace(/\D/g, "");
  const src = source.toLowerCase();
  return out
    .replace(/(?:https?:\/\/)?(?:[a-z0-9-]+\.)+[a-z]{2,}(?:\/[^\s"'<>)]*)?/gi, (m) => {
      const host = m.toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").split("/")[0];
      return OFFICIAL.includes(host) || src.includes(host) ? m : "[check the official website]";
    })
    .replace(/\+?\d[\d\s-]{6,}\d/g, (m) => {
      const d = m.replace(/\D/g, "");
      return d.length < 8 || digits.includes(d) || digits.includes(d.replace(/^91/, "")) ? m : "[check the official number]";
    });
}

# DECODR

**Paste a suspicious message. See every trick it uses, in your own language.**

HACKSPARK 2026 · Team Quantum Crew · Track: FinTech & Business Innovation · Updated 11 Dec 2026

Live demo: https://scamdecoderjr.vercel.app

## The problem

Indians filed 65.89 lakh cyber fraud complaints from 2021 to 2025 and lost over ₹55,050 crore, the Home Ministry told the Lok Sabha in July 2026. Most of it starts with one message: a fake KYC alert, a "digital arrest" call, a task-job offer, a refund QR code. Spam filters say "spam" or nothing. They don't tell people *why* a message is a trap, so the next one works too. Reporting fast works: the 1930 helpline saved ₹11,158 crore up to 30 June 2026.

## What DECODR does

Check any SMS, WhatsApp message, email, call recording, screenshot, link or QR code. DECODR gives:

- a verdict (**Scam**, **Be careful**, **Looks genuine**) and a 0–100 risk score
- the message marked up in red pen: the exact words doing the damage
- each trick named and tied to one of the seven scam principles of Stajano & Wilson (2011): time pressure, authority, need and greed, distraction, kindness, herd, shame
- what the sender wants, what to do now (call 1930, report at cybercrime.gov.in), and one lesson to spot the next scam
- all of it in 15 Indian languages, with read-aloud

## Features

| Where | What it does |
|---|---|
| **Web app** (home page) | Checker sits at the top of the page. Red flags light up while you type. Message, voice and screenshot tabs. |
| **Voice** | Record a call on speaker or upload a voice note; Whisper transcribes it, then it is checked. |
| **Screenshot** | Text read on the device (Tesseract); any QR code in it is decoded and checked too. |
| **Link unmasker** | Follows every redirect hop and loads the page twice, as a scanner and as a phone, to catch cloaked phishing pages. |
| **QR checker** | Reads UPI QR codes and warns when "receive your refund" actually sends money. |
| **Scam Radar** (`/radar`) | Live, anonymous map of what people are reporting. Phone numbers, OTPs and account numbers are removed before saving. Genuine messages are never stored. |
| **Telegram bot** | Forward a message, screenshot or voice note; get the verdict as a reply. |
| **Browser extension** | Blocks sites on the live OpenPhish feed and lookalike bank domains before the page loads. |
| **Android app** | Checks incoming SMS, accepts shares from any app, and can check links before they open. |
| **Installable web app** | "Share → DECODR" from any phone app. |

## How a check works

1. **Rule engine** (`src/lib/signals.ts`): deterministic patterns in English and Hindi for urgency, threats, OTP/PIN requests, fake KYC, police impersonation, short links, throwaway domains and brands linking to the wrong site.
2. **AI forensics** (`src/lib/check.ts`): an LLM on Groq reads the message as untrusted data, quotes each trick and tags its principle. A message that tries to instruct the AI is flagged as a trick.
3. **Blend**: rules can only raise the AI score, never lower it. If the AI is down, the rule engine still answers.

## Tech stack

Next.js 15 (App Router) · React 19 · TypeScript · Tailwind CSS 4 · Groq (gpt-oss-120b / 20b, Whisper large v3 turbo, vision model) · Supabase (Postgres + RLS) · Tesseract.js · jsQR · Chrome MV3 extension · Android (Java) · Vercel (Mumbai region)

Threat intel: OpenPhish, Google Safe Browsing, URLhaus, MalwareBazaar (each optional).

## Run it

```bash
npm install
cp .env.example .env.local   # add GROQ_API_KEY at minimum
npm run dev                  # http://localhost:3000
```

For the Scam Radar database, run `supabase/schema.sql` once in the Supabase SQL editor and set `SUPABASE_URL` and `SUPABASE_KEY`. Without it, the Radar keeps reports in server memory.

## Telegram bot

1. Create a bot with @BotFather and put its token in `TELEGRAM_BOT_TOKEN`.
2. Put any long random string in `TELEGRAM_WEBHOOK_SECRET`.
3. Deploy, then register the webhook once:

```bash
curl "https://api.telegram.org/bot<TOKEN>/setWebhook" -d "url=https://<your-domain>/api/telegram" -d "secret_token=<SECRET>"
```

Requests without the right secret are refused.

## Checks

```bash
node --experimental-strip-types scripts/check-signals.mts
node --experimental-strip-types scripts/check-bot.mts
node --experimental-strip-types scripts/check-qr.mts
node --experimental-strip-types scripts/check-redact.mts
node scripts/smoke.mjs http://localhost:3000   # end-to-end against a running server
```

## Privacy

- Screenshots are read on the device (the Telegram bot and Android app read them on the server).
- Only scam or suspicious verdicts reach the Radar, after phone numbers, OTPs, account numbers, emails and UPI IDs are stripped.
- Link checks refuse private and internal addresses.

## Research

- Stajano, F. & Wilson, P. (2011). *Understanding scam victims: seven principles for systems security.* Communications of the ACM 54(3).
- Roozenbeek et al. (2022). *Psychological inoculation improves resilience against misinformation on social media.* Science Advances 8(34).
- MHA replies in the Lok Sabha, Jul–Aug 2026: 65.89 lakh complaints and ₹55,050 crore lost (2021–2025); ₹11,158 crore saved via 1930 (to 30 June 2026).

Lost money? Call **1930** or report at **cybercrime.gov.in**.

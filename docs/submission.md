# HACKSPARK 2026 submission text

Each field is under the form's 500-character limit (counts in brackets).

## Project Name
DECODR: Check before you tap

## Project Description
DECODR spots scams before Indians lose money. Paste any message, link, QR code, screenshot or voice note and in about 3 seconds get a verdict (Scam, Be careful, Looks genuine) with a 0-100 risk score, each trick named, and what to do next, in 15 Indian languages. It works as a web app, Android app (link guard, share-to-check, SMS watch), Chrome/Firefox extension blocking 149,000+ phishing sites offline, and Telegram bot. 96.7% accurate on 60 real messages.

## Tech Stack
Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS 4. AI: Groq gpt-oss-120b (20b fallback) plus an English/Hindi rule engine; Whisper for voice; Tesseract.js OCR and jsQR on device. Supabase (Postgres) for the anonymous Scam Radar. Deployed on Vercel. Android: native Java WebView app. Browser extension: Chrome MV3 with declarativeNetRequest (OpenPhish + Phishing Army lists), Firefox build. Telegram Bot API webhook.

## GitHub Repository URL
https://github.com/bipinjr/decodr-

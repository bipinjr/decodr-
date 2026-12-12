// Preloads known phishing domains into the browser extension and the Android app, so both block them
// from the first second after install, even offline. Live feeds then keep them current.
//   node scripts/build-blocklist.mjs
// Writes: extension/rules/known-phishing.json (Chrome/Firefox static ruleset)
//         android/assets/known-phishing.txt   (one host per line, read by LinkGuard)
import { mkdirSync, writeFileSync } from "node:fs";

const FEEDS = [
  "https://raw.githubusercontent.com/openphish/public_feed/refs/heads/main/feed.txt", // live, URL per line
  "https://phishing.army/download/phishing_army_blocklist.txt",                      // curated from several sources, host per line
];
// Shared platforms: a listing of the bare domain would block everyone's sites. Subdomains (evil.weebly.com) stay listed.
const NEVER = /^(google|youtube|facebook|instagram|whatsapp|microsoft|live|office|apple|icloud|amazon|amazonaws|github|githubusercontent|gitlab|cloudflare|pages|workers|vercel|netlify|firebaseapp|web|appspot|blogspot|blogger|wixsite|wix|weebly|wordpress|squarespace|godaddysites|webflow|notion|canva|sharepoint|onedrive|dropbox|box|telegram|t|linkedin|twitter|x|bit|tinyurl|gov|nic|bank|co|com|in|org|net)\.[a-z.]+$/;
const HOST = /^(?=.{4,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/;

const hosts = new Set();
for (const url of FEEDS) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  let n = 0;
  for (let line of (await res.text()).split("\n")) {
    line = line.trim().toLowerCase();
    if (!line || line.startsWith("#")) continue;
    let h = line;
    if (line.includes("/")) { try { h = new URL(line).hostname; } catch { continue; } }
    h = h.replace(/^www\./, "");
    if (!HOST.test(h) || NEVER.test(h)) continue;
    hosts.add(h); n++;
  }
  console.log(`${n.toLocaleString()} from ${url}`);
}
const list = [...hosts].sort();
if (list.length < 1000) throw new Error(`only ${list.length} hosts: a feed looks broken, keeping the old lists`);

// One rule can carry many domains (requestDomains also matches subdomains); chunks keep each rule small.
const CHUNK = 5000;
const rules = [];
for (let i = 0; i < list.length; i += CHUNK) rules.push({
  id: rules.length + 1, priority: 1,
  action: { type: "redirect", redirect: { extensionPath: "/warning.html?src=list" } },
  condition: { requestDomains: list.slice(i, i + CHUNK), resourceTypes: ["main_frame"] },
});
mkdirSync("extension/rules", { recursive: true });
writeFileSync("extension/rules/known-phishing.json", JSON.stringify(rules));
writeFileSync("extension/rules/meta.json", JSON.stringify({ count: list.length, builtAt: new Date().toISOString().slice(0, 10) }));
mkdirSync("android/assets", { recursive: true });
writeFileSync("android/assets/known-phishing.txt", list.join("\n") + "\n");
console.log(`${list.length.toLocaleString()} known phishing hosts -> ${rules.length} extension rules + android asset`);

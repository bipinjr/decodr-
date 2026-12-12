// DECODR guard: runs in the background and stops dangerous pages before they load.
//  1. Known phishing sites -> declarativeNetRequest redirect rules (blocked before any request):
//     ~150k preloaded at build time (rules/known-phishing.json, scripts/build-blocklist.mjs) + the live OpenPhish feed.
//  2. Every other top-level page -> offline look-alike checks (guard.js) -> redirect to the warning page.
if (typeof importScripts === "function") importScripts("guard.js"); // Chrome service worker; Firefox loads guard.js via manifest scripts

const FEED = "https://raw.githubusercontent.com/openphish/public_feed/refs/heads/main/feed.txt";
const WARNING = chrome.runtime.getURL("warning.html");
const MAX_FEED = 20000; // one domain-list rule: no regex, so Chrome's 1,000-regex-rule cap never applies
const LIVE_ID = 1;

async function settings() {
  const s = await chrome.storage.local.get({ enabled: true, blocked: 0, recent: [] });
  return s;
}

// ---------- Feed -> blocking rules ----------
async function knownCount() {
  try { return (await (await fetch(chrome.runtime.getURL("rules/meta.json"))).json()).count; } catch { return 0; }
}

async function refreshFeed() {
  const { enabled } = await settings();
  // The preloaded list follows the on/off switch too.
  await chrome.declarativeNetRequest.updateEnabledRulesets(enabled ? { enableRulesetIds: ["known-phishing"] } : { disableRulesetIds: ["known-phishing"] }).catch(() => {});
  if (enabled) chrome.storage.local.get("feedSize").then(async ({ feedSize }) => feedSize || chrome.storage.local.set({ feedSize: await knownCount() }));
  const old = (await chrome.declarativeNetRequest.getDynamicRules()).map((r) => r.id);
  if (!enabled) { await chrome.declarativeNetRequest.updateDynamicRules({ removeRuleIds: old }); return; }
  try {
    const txt = await (await fetch(FEED, { cache: "no-store" })).text();
    const hosts = [...new Set(txt.split("\n").map((l) => { try { return new URL(l.trim()).hostname.replace(/^www\./, ""); } catch { return null; } }).filter(Boolean))]
      .filter((h) => !/(^|\.)(google|microsoft|github|githubusercontent|cloudflare|amazonaws|vercel|netlify|firebaseapp|web\.app|blogspot|wixsite|weebly)\.[a-z.]+$/.test(h)) // never blanket-block shared hosting
      .slice(0, MAX_FEED);
    if (hosts.length < 10) return; // broken feed: keep the old rules
    const rules = [{
      id: LIVE_ID, priority: 2,
      action: { type: "redirect", redirect: { extensionPath: "/warning.html?src=feed" } },
      condition: { requestDomains: hosts, resourceTypes: ["main_frame"] },
    }];
    await chrome.declarativeNetRequest.updateDynamicRules({ removeRuleIds: old, addRules: rules });
    await chrome.storage.local.set({ feedSize: (await knownCount()) + hosts.length, feedAt: Date.now() });
  } catch {
    await chrome.storage.local.set({ feedError: Date.now() }); // offline: keep previous rules, popup says so
  }
}

// ---------- Look-alike check on every top-level navigation ----------
async function guard(tabId, url, extra) {
  const { enabled } = await settings();
  if (!enabled) return false;
  const host = new URL(url).hostname;
  const { allow = [] } = await chrome.storage.session.get("allow");
  if (allow.includes(host)) return false;
  const reasons = linkReasons(url);
  if (!shouldBlock(reasons)) return false;
  const why = (extra ? [{ weight: 25, ...extra }, ...reasons] : reasons).map((r) => ({ label: r.label, weight: r.weight }));
  chrome.tabs.update(tabId, { url: `${WARNING}?src=rules&u=${encodeURIComponent(url)}&why=${encodeURIComponent(JSON.stringify(why))}` }).catch(() => {});
  return true;
}
chrome.webNavigation.onBeforeNavigate.addListener((d) => {
  if (d.frameId !== 0 || !/^https?:/.test(d.url)) return;
  chrome.storage.session.set({ [`nav:${d.tabId}`]: d.url }); // list blocks redirect without the address: the warning page reads it here
  guard(d.tabId, d.url);
});
// Hurdle: a safe-looking link can bounce (server 30x / JS) to the real phishing page. Judge where you LAND.
chrome.webNavigation.onCommitted.addListener((d) => {
  if (d.frameId !== 0 || !/^https?:/.test(d.url)) return;
  const q = d.transitionQualifiers || [];
  const redirected = q.includes("server_redirect") || q.includes("client_redirect");
  (redirected ? guard(d.tabId, d.url, { label: "You were silently redirected here from a different link" }) : Promise.resolve(false))
    .then((blocked) => blocked || chrome.storage.session.set({ [`safe:${d.tabId}`]: d.url })); // last page you were really on, for "Go back""
});
// A dead phishing host fails fast (DNS error) and Chrome's error page can overwrite our redirect: warn again on the error.
chrome.webNavigation.onErrorOccurred.addListener((d) => {
  if (d.frameId === 0 && /^https?:/.test(d.url) && !/ERR_ABORTED/.test(d.error)) guard(d.tabId, d.url);
});
// Server-side redirect hops (30x) never fire onBeforeNavigate and may never commit (dead phishing hosts),
// so watch the redirect itself and judge the next hop before Chrome follows it.
chrome.webRequest.onBeforeRedirect.addListener((d) => {
  if (d.tabId >= 0 && /^https?:/.test(d.redirectUrl)) guard(d.tabId, d.redirectUrl, { label: "A link you opened secretly redirected here" });
}, { urls: ["<all_urls>"], types: ["main_frame"] });

// Remember which tab opened which, so "Go back" can return you to it.
chrome.tabs.onCreated.addListener((t) => t.openerTabId && chrome.storage.session.set({ [`opener:${t.id}`]: t.openerTabId }));
chrome.tabs.onRemoved.addListener((id) => chrome.storage.session.remove([`opener:${id}`, `safe:${id}`, `nav:${id}`]));
// Chrome swaps tab ids when a prerendered page is shown: carry "where you were" over to the new id.
chrome.tabs.onReplaced.addListener(async (added, removed) => {
  const s = await chrome.storage.session.get([`opener:${removed}`, `safe:${removed}`]);
  const next = {};
  if (s[`opener:${removed}`]) next[`opener:${added}`] = s[`opener:${removed}`];
  if (s[`safe:${removed}`]) next[`safe:${added}`] = s[`safe:${removed}`];
  if (Object.keys(next).length) chrome.storage.session.set(next);
});

async function goBack(tabId) {
  const s = await chrome.storage.session.get([`safe:${tabId}`, `opener:${tabId}`]);
  const prev = s[`safe:${tabId}`], opener = s[`opener:${tabId}`];
  if (prev) return chrome.tabs.update(tabId, { url: prev });          // undo: same tab, previous page
  if (opener) {                                                        // link opened a new tab: return to where it came from
    try { const t = await chrome.tabs.update(opener, { active: true }); await chrome.windows.update(t.windowId, { focused: true }); return chrome.tabs.remove(tabId); } catch {}
  }
  return chrome.tabs.update(tabId, { url: "chrome://newtab" });
}

// Count every block (both paths land on the warning page).
chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
  if (msg.type === "blocked") {
    settings().then(async (s) => {
      const host = (u) => { try { return new URL(u).hostname; } catch { return u; } };
      const recent = [{ url: msg.url, at: Date.now() }, ...s.recent.filter((r) => host(r.url) !== host(msg.url))].slice(0, 5);
      await chrome.storage.local.set({ blocked: s.blocked + 1, recent });
      chrome.action.setBadgeText({ text: String(s.blocked + 1) });
      chrome.action.setBadgeBackgroundColor({ color: "#d93226" });
    });
  }
  if (msg.type === "allow") {
    chrome.storage.session.get("allow").then(async ({ allow = [] }) => {
      await chrome.storage.session.set({ allow: [...allow, msg.host] });
      // "Open anyway" must beat the list rules too: a higher-priority allow rule, gone when the browser closes.
      const id = 100000 + allow.length;
      await chrome.declarativeNetRequest.updateSessionRules({ addRules: [{ id, priority: 9, action: { type: "allow" }, condition: { requestDomains: [msg.host], resourceTypes: ["main_frame"] } }] }).catch(() => {});
      reply(true);
    });
    return true;
  }
  if (msg.type === "toggle") refreshFeed();
  if (msg.type === "back") { goBack(msg.tabId); return; }
  if (msg.type === "lastNav") { chrome.storage.session.get(`nav:${msg.tabId}`).then((s) => reply(s[`nav:${msg.tabId}`] || "")); return true; }
});

// ---------- Context menu: check a link / text on demand ----------
chrome.runtime.onInstalled.addListener(() => {
  if (chrome.contextMenus) {
  chrome.contextMenus.create({ id: "tl-text", title: "Check with DECODR", contexts: ["selection"] });
  chrome.contextMenus.create({ id: "tl-link", title: "Unmask this link with DECODR", contexts: ["link"] });
  chrome.contextMenus.create({ id: "tl-qr", title: "Scan this QR code with DECODR", contexts: ["image"] });
  } // no context menus on Firefox for Android
  chrome.alarms.create("feed", { periodInMinutes: 30 });
  refreshFeed();
});
chrome.runtime.onStartup.addListener(refreshFeed);
chrome.alarms.onAlarm.addListener((a) => a.name === "feed" && refreshFeed());

chrome.contextMenus?.onClicked.addListener(async (info) => {
  const pending = info.menuItemId === "tl-link" ? { kind: "link", value: info.linkUrl } : info.menuItemId === "tl-qr" ? { kind: "qr", value: info.srcUrl } : { kind: "text", value: info.selectionText };
  await chrome.storage.session.set({ pending });
  chrome.action.openPopup?.().catch(() => {});
});

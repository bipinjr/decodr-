// Self-check for the case file, plan cookie and team helpers. No network.
// Run: node --experimental-strip-types scripts/check-paid.mts
import assert from "node:assert/strict";
import { firstSteps, readAnswers, removeNewContacts, template } from "../src/lib/casefile.ts";
import { isTestKey, readCustomer, signCustomer } from "../src/lib/plan-core.ts";
import { blend, ruleRow, splitMessages, verdictOf } from "../src/lib/team.ts";

// First steps: money lost means 1930 comes first; nothing lost means no bank call.
const none = readAnswers({});
assert.match(firstSteps(readAnswers({ paid: true }))[0], /1930/);
assert.ok(!firstSteps(none).some((s) => /bank on the number/.test(s)));
assert.match(firstSteps(readAnswers({ installed: true }))[0], /flight mode/);

// Answers: only real booleans count, and odd input is trimmed or dropped.
const odd = readAnswers({ paid: "yes", amount: "Rs 4,999 <b>", how: "Bitcoin", when: "x".repeat(200) });
assert.deepEqual([odd.paid, odd.amount, odd.how, odd.when.length], [false, "4,999", "", 60]);
assert.equal(readAnswers(null).clicked, false);

// The fixed form never invents: unknown facts stay as [blanks].
const t = template("Pay Rs 25 at http://indiapost-redelivery.top", "Parcel scam", readAnswers({ clicked: true, paid: true }));
for (const blank of ["[amount]", "[date and time]", "[how you paid]", "[reference number]"]) assert.ok(t.complaint.includes(blank), blank);
assert.ok(t.complaint.includes("opened the link and sent money"));
assert.equal(template("hello there", "", none).bankMessage, "");
assert.equal(t.model, null);

// A victim must never be handed a new number or site by the AI.
const src = "Call 98765 43210 or open http://sbi-kyc.xyz";
const out = removeNewContacts("They used 9876543210 and sbi-kyc.xyz. Call 1930, cybercrime.gov.in, or our helpline +91 90000 11111 at help-refund.com. Lost Rs 84,500.", src);
assert.ok(out.includes("9876543210") && out.includes("sbi-kyc.xyz") && out.includes("1930") && out.includes("cybercrime.gov.in") && out.includes("84,500"), out);
assert.ok(!out.includes("90000") && !out.includes("help-refund"), out);

// Plan cookie: signed, and useless when changed or signed with another key.
const secret = "sk_test_abc", cookie = signCustomer("cus_123", secret);
assert.equal(readCustomer(cookie, secret), "cus_123");
assert.equal(readCustomer(cookie.replace("cus_123", "cus_999"), secret), null);
assert.equal(readCustomer(cookie, "sk_test_other"), null);
assert.equal(readCustomer(cookie, ""), null);
for (const bad of [undefined, "", "cus_123", "cus_123.", `${cookie}.x`]) assert.equal(readCustomer(bad, secret), null);
assert.ok(isTestKey("sk_test_abc") && isTestKey("rkcs_test_abc123") && isTestKey(" rk_test_a "));
assert.ok(!isTestKey("sk_live_abc") && !isTestKey("") && !isTestKey("sk_live_x_test_y"));

// Team inbox.
assert.deepEqual(splitMessages("first message\nsecond line\n\nanother one\r\n\r\n  \nok"), ["first message\nsecond line", "another one"]);
assert.equal(splitMessages("line number one\nline number two").length, 2);
assert.equal(splitMessages("").length, 0);
assert.notEqual(ruleRow("Dear customer your SBI account will be blocked today. Update PAN at http://sbi-kyc-update.xyz now", 1).verdict, "likely_safe");
assert.ok(blend(20, 90) > 20 && blend(90, 0) === 90, "rules raise the score and never lower it");
assert.deepEqual([verdictOf(65), verdictOf(64), verdictOf(34)], ["scam", "suspicious", "likely_safe"]);
console.log("check-paid: all passed");

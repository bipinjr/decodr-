import { limited } from "./ratelimit";

// Claude costs money per call and the site is public, so three caps stand in front of the key:
// 1. each visitor: a few calls a minute and a few dozen a day, across every feature that uses Claude;
// 2. the whole site: CLAUDE_DAILY_MAX units a day (a check or a screenshot is 1, a case file 2, a team report 4);
// 3. the prepaid credit on the Claude account, which is the only hard limit.
// Past a cap the app doesn't fail: Groq, the rule engine or the fixed form answers instead.
// shortcut: 1 and 2 are counted in this server instance's memory. Vercel can run several instances, so treat them as brakes, not a wall.
export const visitorMayUseClaude = (req: Request) =>
  !limited(req, 10, 60_000, "claude-min:") && !limited(req, 60, 86_400_000, "claude-day:");

let day = "", used = 0;
export function spend(units = 1): void {
  const max = Number(process.env.CLAUDE_DAILY_MAX) || 250;
  const today = new Date().toISOString().slice(0, 10);
  if (today !== day) { day = today; used = 0; }
  if (used + units > max) throw new Error("the site's daily Claude limit is reached");
  used += units;
}

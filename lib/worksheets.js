import { displayName } from "@/lib/auth";
import { query } from "@/lib/db";

// Every PER_PRIZE worksheets earns a prize; Charlie (or a parent) picks which one.
export const PER_PRIZE = 5;
export const PRIZES = {
  tv: { label: "Extra episode of TV", emoji: "📺" },
  icecream: { label: "Bowl of ice cream", emoji: "🍨" },
};

export async function worksheetState() {
  const { rows: c } = await query("SELECT count(*)::int AS n FROM events WHERE kind = 'worksheet'");
  const total = c[0].n;
  const earned = Math.floor(total / PER_PRIZE);
  // prizes beyond what's earned (e.g. a worksheet was removed afterwards) don't count
  const { rows } = await query("SELECT n, choice, chosen_by, chosen_at, given_at FROM prizes WHERE n <= $1 ORDER BY n", [earned]);
  const chosen = new Set(rows.map((r) => r.n));
  let pending = null; // a prize that's been earned but not picked yet
  for (let n = 1; n <= earned; n++) if (!chosen.has(n)) { pending = n; break; }
  return {
    total,
    perPrize: PER_PRIZE,
    // a just-finished set stays full until the prize is picked
    progress: pending ? PER_PRIZE : total % PER_PRIZE,
    pending,
    prizesEarned: earned,
    waiting: rows // picked but not handed out yet
      .filter((r) => !r.given_at)
      .map((r) => ({ n: r.n, choice: r.choice, chosenBy: displayName(r.chosen_by), chosenAt: r.chosen_at })),
  };
}

export async function addWorksheet(user) {
  await query("INSERT INTO events (kind, logged_by) VALUES ('worksheet', $1)", [user]);
}

export async function choosePrize(choice, user) {
  if (!PRIZES[choice]) return { error: "Bad prize", status: 400 };
  const s = await worksheetState();
  if (!s.pending) return { error: "No prize to pick right now", status: 409 };
  // ON CONFLICT: a double-tap (or both phones at once) picks only once
  await query("INSERT INTO prizes (n, choice, chosen_by) VALUES ($1, $2, $3) ON CONFLICT (n) DO NOTHING", [s.pending, choice, user]);
  return {};
}

export async function markGiven(n) {
  await query("UPDATE prizes SET given_at = now() WHERE n = $1 AND given_at IS NULL", [n]);
}

// Who has which share of the pot so far. A winning call adds its profit, as a percent of the whole pot when it
// closed, to its caller's score; a loss adds nothing and
// takes nothing away. A caller's share is their score over everyone's. At the goal the whole pot is paid
// out by share, and then the bot stops. Until then shares are locked. After the goal each handle's owner withdraws
// their own part on the site, from a locked payout account; the fund manager cannot pay anyone.

import type { Caller, Stats, Trade } from "@/lib/data"

export const GOAL_USD = 100_000
/** The one line for the day the goal is reached: the bot's single tweet (docs/trading.md) and the site's stopped state say the same. */
export const GOAL_LINE = "$100 to $100,000. Paying the comrades. Back soon, don't touch anything."

/** The pot as the chain keeps it (`pot/official`), in points and millionths of a dollar. */
export type ChainPot = { points?: number; reachedUsdc?: number; payUsdc?: number | null; paidUsdc?: number }
/** One handle's share as the chain keeps it (`shares/<handle>`). */
export type ChainShare = { points?: number; paidUsdc?: number }

/**
 * What a handle's owner can withdraw after the goal, in millionths of a dollar: the whole fund as counted at the goal,
 * divided by all points, rounded down, times this handle's points. The same sum the rule on chain does (policy.json, sharedraws).
 * 0 before the goal, with no points, or once withdrawn.
 */
export function drawMicro(pot: ChainPot | null | undefined, share: ChainShare | null | undefined): number {
  const all = Number(pot?.points ?? 0)
  const mine = Number(share?.points ?? 0)
  if (!(Number(pot?.reachedUsdc ?? 0) > 0) || all <= 0 || mine <= 0 || Number(share?.paidUsdc ?? 0) > 0) return 0
  return Math.floor(Number(pot?.payUsdc ?? 0) / all) * mine
}

/** What a closed trade returned on its stake, in percent. */
export function gainPct(t: Trade): number | null {
  if (typeof t.gainPct === "number") return t.gainPct
  if (t.status !== "closed" || !t.sizeUsd || t.pnlUsd == null) return null
  return (t.pnlUsd / t.sizeUsd) * 100
}

export type ShareRow = {
  handle: string
  score: number
  /** Percent of the pot, 0 to 100. */
  sharePct: number
  /** That share of the fund as it stands today. */
  worthUsd: number
  wins: number
  taken: number
  calls: number
  place: number | null
}

/** The pot as it stands: the whole fund, which callers split by share at the goal. */
export const potToday = (stats: Stats | null | undefined) => Math.max(0, stats?.fundUsd ?? 0)

/** How far the fund is toward the goal, 0 to 1. */
export const progress = (stats: Stats | null | undefined) => Math.min(1, Math.max(0, (stats?.fundUsd ?? 0) / GOAL_USD))

/** Every caller with their share, largest first. Callers with no score yet follow, by calls taken then calls made. */
export function shareRows(callers: Caller[] | null | undefined, stats: Stats | null | undefined): ShareRow[] {
  const list = (callers ?? []).filter((c) => (c.calls ?? 0) > 0 || (c.score ?? 0) > 0)
  const total = list.reduce((sum, c) => sum + Math.max(0, c.score ?? 0), 0)
  const pot = potToday(stats)
  const rows = list.map((c) => {
    const score = Math.max(0, c.score ?? 0)
    const sharePct = total > 0 ? (score / total) * 100 : 0
    return { handle: c.id, score, sharePct, worthUsd: (sharePct / 100) * pot, wins: c.wins ?? 0, taken: c.taken ?? 0, calls: c.calls ?? 0, place: null as number | null }
  })
  rows.sort((a, b) => b.score - a.score || b.wins - a.wins || b.taken - a.taken || b.calls - a.calls || a.handle.localeCompare(b.handle))
  let place = 0
  return rows.map((row) => (row.score > 0 ? { ...row, place: ++place } : row))
}

/** "12.4%": a share for reading. One decimal, and a small share is never shown as zero. */
export function sharePct(value: number): string {
  if (value <= 0) return "0%"
  if (value < 0.1) return "under 0.1%"
  return (value >= 99.95 ? "100" : value.toFixed(1)) + "%"
}

/**
 * What a closed trade added to its caller's score: its profit as a percent of the pot when it closed. The record keeps
 * it in `points`, hundredths of a percent, the same number as on chain. 0 for a loss or a trade with no points yet.
 */
export function scoreOf(t: Trade): number {
  return typeof t.points === "number" && t.points > 0 ? t.points / 100 : 0
}

/** "+1.7": what a win added to a score. Two decimals below a tenth, so a small win on a large pot still shows. */
export const points = (value: number | null | undefined) => (value == null ? "-" : (value >= 0 ? "+" : "") + value.toFixed(value > 0 && value < 0.1 ? 2 : 1))

/** "Your share: 12.4% of the pot. Worth $6.20 today. Unlocks at $100,000." */
export function shareLine(row: Pick<ShareRow, "sharePct" | "worthUsd">): string {
  const worth = "$" + row.worthUsd.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  return `Your share: ${sharePct(row.sharePct)} of the pot. Worth ${worth} today. Unlocks at $100,000.`
}

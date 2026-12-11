// Who owns the pot. A winning call adds its percent gain to its caller's score; a loss adds nothing and
// takes nothing away. A caller's share is their score over everyone's. At the goal, half the fund is paid
// to callers by share. Until then shares are locked.

import type { Caller, Stats, Trade } from "@/lib/data"

export const GOAL_USD = 100_000

/** What a closed trade returned on its stake, in percent. */
export function gainPct(t: Trade): number | null {
  if (typeof t.gainPct === "number") return t.gainPct
  if (t.status !== "closed" || !t.sizeUsd || t.pnlUsd == null) return null
  return (t.pnlUsd / t.sizeUsd) * 100
}

export type ShareRow = {
  handle: string
  score: number
  /** Percent of the callers' half, 0 to 100. */
  sharePct: number
  /** That share of half the fund as it stands today. */
  worthUsd: number
  wins: number
  taken: number
  calls: number
  place: number | null
}

/** Half of the fund as it stands: what callers would split today. */
export const callersHalf = (stats: Stats | null | undefined) => Math.max(0, stats?.fundUsd ?? 0) / 2

/** How far the fund is toward the goal, 0 to 1. */
export const progress = (stats: Stats | null | undefined) => Math.min(1, Math.max(0, (stats?.fundUsd ?? 0) / GOAL_USD))

/** Every caller with their share, largest first. Callers with no score yet follow, by calls taken then calls made. */
export function shareRows(callers: Caller[] | null | undefined, stats: Stats | null | undefined): ShareRow[] {
  const list = (callers ?? []).filter((c) => (c.calls ?? 0) > 0 || (c.score ?? 0) > 0)
  const total = list.reduce((sum, c) => sum + Math.max(0, c.score ?? 0), 0)
  const half = callersHalf(stats)
  const rows = list.map((c) => {
    const score = Math.max(0, c.score ?? 0)
    const sharePct = total > 0 ? (score / total) * 100 : 0
    return { handle: c.id, score, sharePct, worthUsd: (sharePct / 100) * half, wins: c.wins ?? 0, taken: c.taken ?? 0, calls: c.calls ?? 0, place: null as number | null }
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

/** "+5.3": what a win added to a score. */
export const points = (value: number | null | undefined) => (value == null ? "-" : (value >= 0 ? "+" : "") + value.toFixed(1))

/** "Your share: 12.4% of the callers' half. Worth $6.20 today. Unlocks at $100,000." */
export function shareLine(row: Pick<ShareRow, "sharePct" | "worthUsd">): string {
  const worth = "$" + row.worthUsd.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  return `Your share: ${sharePct(row.sharePct)} of the callers' half. Worth ${worth} today. Unlocks at $100,000.`
}

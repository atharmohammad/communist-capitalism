// The callers' ranking, worked out from the payment records: closed trades and what each really paid its caller.
// Open trades never count. A week runs Monday 00:00 UTC to the next Monday.

import type { Trade } from "@/lib/data"

export type Ranked = {
  handle: string
  /** USDC really paid to this caller in the period. */
  paidUsd: number
  /** Trades of theirs that closed in profit in the period. */
  won: number
  /** Trades of theirs that closed in the period. */
  taken: number
  /** When they were first paid in the period; null when they were not. */
  firstPaidAt: number | null
  /** 1 for the top caller. Null for a caller who was not paid in the period. */
  place: number | null
}

/** Monday 00:00 UTC of the week that holds `nowMs`, in seconds. */
export function weekStart(nowMs = Date.now()): number {
  const d = new Date(nowMs)
  const sinceMonday = (d.getUTCDay() + 6) % 7
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - sinceMonday) / 1000
}

const paid = (t: Trade) => (t.status === "closed" && (t.payoutUsd ?? 0) > 0 ? (t.payoutUsd as number) : 0)

/** Closed trades that paid their caller, newest first: the payment records. */
export function payouts(trades: Trade[] | null | undefined, since = 0): Trade[] {
  return (trades ?? []).filter((t) => paid(t) > 0 && (t.closedAt ?? 0) >= since).sort((a, b) => (b.closedAt ?? 0) - (a.closedAt ?? 0))
}

/**
 * Callers ranked by USDC really paid since `since`. Ties go to more wins, then to who was paid first.
 * Callers with closed trades but no payout in the period follow, without a place.
 */
export function rank(trades: Trade[] | null | undefined, since = 0): Ranked[] {
  const by = new Map<string, Ranked & { micro: number }>()
  for (const t of trades ?? []) {
    if (t.status !== "closed" || (t.closedAt ?? 0) < since || !t.handle) continue
    const row = by.get(t.handle) ?? { handle: t.handle, paidUsd: 0, micro: 0, won: 0, taken: 0, firstPaidAt: null, place: null }
    row.taken += 1
    if ((t.pnlUsd ?? 0) > 0) row.won += 1
    const amount = paid(t)
    if (amount > 0) {
      row.micro += Math.round(amount * 1e6)
      row.firstPaidAt = Math.min(row.firstPaidAt ?? Infinity, t.closedAt ?? Infinity)
    }
    by.set(t.handle, row)
  }
  const rows = [...by.values()].map(({ micro, ...row }) => ({ ...row, paidUsd: micro / 1e6 }))
  rows.sort(
    (a, b) => b.paidUsd - a.paidUsd || b.won - a.won || (a.firstPaidAt ?? Infinity) - (b.firstPaidAt ?? Infinity) || b.taken - a.taken || a.handle.localeCompare(b.handle)
  )
  let place = 0
  return rows.map((row) => (row.paidUsd > 0 ? { ...row, place: ++place } : row))
}

/** The total of what the ranked callers were paid. */
export function totalPaid(rows: Ranked[]): number {
  return Math.round(rows.reduce((sum, r) => sum + r.paidUsd * 1e6, 0)) / 1e6
}

// The pot's own sums. Kept apart from the page so they can be checked on their own (scripts/test-pot.ts).
// What the creator puts in is never a gain: a deposit is added to the cash and to nothing else, so "started with"
// rises by exactly the deposit and "since the start" does not move. Gains come only from trades.
import { tradePoints, tradeReturnPct, type Stats, type Trade } from "./data.ts"

/** What an open trade has made or lost so far at its last price, in dollars on its stake. */
export function openPnl(t: Trade): number | null {
  const move = tradeReturnPct(t)
  return move == null ? null : (t.sizeUsd * move) / 100
}

/**
 * The pot right now: the cash plus every open trade at its last price. The watcher saves prices every minute,
 * so this moves between the fund manager's own updates of the recorded total.
 */
export function potNow(stats: Stats | null | undefined, open: Trade[]): number | null {
  if (!stats) return null
  if (stats.cashUsd == null) return stats.fundUsd ?? null
  return stats.cashUsd + open.reduce((sum, t) => sum + (t.sizeUsd ?? 0) + (openPnl(t) ?? 0), 0)
}

/** What the pot started with: everything put in. It is what the pot holds now, less everything trading has made or lost. */
export function potStart(stats: Stats | null | undefined, open: Trade[]): number | null {
  const now = potNow(stats, open)
  if (now == null) return null
  const unrealised = open.reduce((sum, t) => sum + (openPnl(t) ?? 0), 0)
  return now - unrealised - (stats?.realisedUsd ?? 0)
}

/** The totals after the creator puts money in: the cash and the fund rise by the deposit. Nothing else changes. */
export function afterDeposit(stats: Stats, usd: number): Stats {
  return { ...stats, cashUsd: (stats.cashUsd ?? 0) + usd, fundUsd: (stats.fundUsd ?? 0) + usd }
}

export type PotPoint = { t: number; v: number }

/** The pot over time: the start, plus each trade's profit or loss as its price moved, kept at its result once closed. */
export function potSeries(trades: Trade[], start: number): PotPoint[] {
  const tracks = trades.map((tr) => {
    const pts = tradePoints(tr).map((pt) => {
      const move = tradeReturnPct(tr, pt.p)
      return { t: tr.openedAt + pt.s, v: move == null ? 0 : (tr.sizeUsd * move) / 100 }
    })
    if (tr.status === "closed" && pts.length) pts[pts.length - 1] = { t: tr.closedAt ?? pts[pts.length - 1].t, v: tr.pnlUsd ?? pts[pts.length - 1].v }
    return pts
  })
  const times = [...new Set(tracks.flatMap((pts) => pts.map((p) => p.t)))].sort((x, y) => x - y)
  const idx = tracks.map(() => -1)
  return times.map((time) => {
    let v = start
    tracks.forEach((pts, i) => {
      while (idx[i] + 1 < pts.length && pts[idx[i] + 1].t <= time) idx[i] += 1
      if (idx[i] >= 0) v += pts[idx[i]].v
    })
    return { t: time, v }
  })
}

import { useMemo, type ReactNode } from "react"

import { openPnl } from "@/components/home-board"
import { potUsd } from "@/components/opening"
import { Skeleton } from "@/components/ui/skeleton"
import { useLive } from "@/hooks/use-live"
import { tradePoints, tradeReturnPct, usd, type Caller, type Stats, type Trade } from "@/lib/data"
import { cn } from "@/lib/utils"

type Pt = { t: number; v: number }

/**
 * The pot right now: the cash plus every open trade at its last price. The watcher saves prices every minute,
 * so this moves between the fund manager's own updates of the recorded total.
 */
export function potNow(stats: Stats | null | undefined, open: Trade[]): number | null {
  if (!stats) return null
  if (stats.cashUsd == null) return stats.fundUsd ?? null
  return stats.cashUsd + open.reduce((sum, t) => sum + (t.sizeUsd ?? 0) + (openPnl(t) ?? 0), 0)
}

/** What the pot started with: what it holds now, less everything trading has made or lost. */
export function potStart(stats: Stats | null | undefined, open: Trade[]): number | null {
  const now = potNow(stats, open)
  if (now == null) return null
  const unrealised = open.reduce((sum, t) => sum + (openPnl(t) ?? 0), 0)
  return now - unrealised - (stats?.realisedUsd ?? 0)
}

/** The pot over time: the start, plus each trade's profit or loss as its price moved, kept at its result once closed. */
export function potSeries(trades: Trade[], start: number): Pt[] {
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

/** The pot's line, with a pulsing dot on the value now. Green above what it started with, red below. */
function PotGraph({ trades, start, now }: { trades: Trade[]; start: number; now: number }) {
  const line = useMemo(() => potSeries(trades, start), [trades, start])
  const clock = Math.floor(Date.now() / 1000)
  const first = line[0]?.t ?? clock - 3600
  const pts: Pt[] = [{ t: first - Math.max(60, (clock - first) * 0.04), v: start }, ...line, { t: Math.max(clock, line[line.length - 1]?.t ?? clock), v: now }]
  const t0 = pts[0].t
  const span = Math.max(1, pts[pts.length - 1].t - t0)
  const lo = Math.min(start, ...pts.map((p) => p.v))
  const hi = Math.max(start, ...pts.map((p) => p.v))
  const pad = (hi - lo) * 0.18 || Math.max(0.01, start * 0.01)
  const x = (t: number) => ((t - t0) / span) * 100
  const y = (v: number) => ((hi + pad - v) / (hi - lo + 2 * pad)) * 100
  const d = "M" + pts.map((p) => `${x(p.t).toFixed(2)} ${y(p.v).toFixed(2)}`).join(" L")
  const paint = now > start ? "var(--success)" : now < start ? "var(--destructive)" : "var(--foreground)"
  return (
    <div className="relative mr-3 h-[120px] sm:h-[170px]" role="img" aria-label="The pot over time">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="size-full overflow-visible" aria-hidden>
        <line x1="0" x2="100" y1={y(start)} y2={y(start)} vectorEffect="non-scaling-stroke" strokeDasharray="6 6" stroke="var(--foreground)" strokeWidth="2" />
        <path d={d} fill="none" vectorEffect="non-scaling-stroke" strokeWidth="4" strokeLinejoin="miter" style={{ stroke: paint }} />
      </svg>
      <span className="absolute left-0 -translate-y-full pb-1 text-[0.6875rem] font-bold tracking-wide uppercase" style={{ top: `${y(start)}%` }}>
        Started with {potUsd(start)}
      </span>
      <span className="absolute size-0" style={{ left: "100%", top: `${y(now)}%`, color: paint }} aria-hidden>
        <span className="absolute -top-3 -left-3 size-6 rounded-full bg-current opacity-50 motion-safe:animate-ping" />
        <span className="absolute -top-2 -left-2 size-4 rounded-full border-2 border-foreground bg-current" />
      </span>
    </div>
  )
}

function Cell({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="min-w-0 border-t-2 border-foreground pt-2 sm:border-t-0 sm:border-l-2 sm:pt-0 sm:pl-4 sm:first:border-l-0 sm:first:pl-0">
      <div className="truncate font-heading text-3xl leading-none uppercase tabular-nums sm:text-4xl">{children}</div>
      <div className="mt-1 text-xs font-bold tracking-wide uppercase">{name}</div>
    </div>
  )
}

/** The people's pot: the live total, its line, then what it started with, calls won, comrades and what is paid out at the goal. */
export function PeoplesPot({ stats, open, loading }: { stats: Stats | null | undefined; open: Trade[]; loading: boolean }) {
  // The newest closed trades carry the line's past.
  const closedLive = useLive<Trade[]>("trades", { filter: { status: "closed" }, sort: { closedAt: -1 }, limit: 100 })
  const callers = useLive<Caller[]>("callers", { limit: 500 })
  const all = useMemo(() => [...(closedLive.data ?? []), ...open], [closedLive.data, open])
  const now = potNow(stats, open)
  const start = potStart(stats, open)
  const comrades = (callers.data ?? []).filter((c) => (c.calls ?? 0) > 0 || (c.score ?? 0) > 0).length
  const change = now != null && start != null ? now - start : null
  return (
    <div className="border-2 border-foreground bg-card px-4 py-4 sm:px-6 sm:py-5">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-1">
        {loading || now == null ? (
          <Skeleton className="h-20 w-64 sm:h-28" />
        ) : (
          <div key={now.toFixed(2)} className="font-heading text-[4.5rem] leading-[0.95] text-primary tabular-nums motion-safe:animate-[tick_0.7s_ease-out] sm:text-[7.5rem]">
            {potUsd(now)}
          </div>
        )}
        <div className="pb-1 text-sm font-bold uppercase sm:pb-3 sm:text-right">
          <div>In the people's pot, live</div>
          {change != null && change !== 0 ? <div className={cn("tabular-nums", change > 0 ? "text-success" : "text-destructive")}>{usd(change, true)} since the start</div> : null}
        </div>
      </div>
      {now != null && start != null ? (
        <div className="mt-5">
          <PotGraph trades={all} start={start} now={now} />
        </div>
      ) : null}
      <div className="mt-5 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4 sm:border-t-2 sm:border-foreground sm:pt-3">
        <Cell name="Started with">{start == null ? "-" : potUsd(start)}</Cell>
        <Cell name="Calls won">{stats ? String(stats.wins ?? 0) : "-"}</Cell>
        <Cell name="Comrades">{callers.data ? String(comrades) : "-"}</Cell>
        <Cell name="Paid out at the goal">All of it</Cell>
      </div>
    </div>
  )
}

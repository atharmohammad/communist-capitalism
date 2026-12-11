import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { Link } from "react-router"

import { CallerFace, PriceChart, TimeLeft } from "@/components/live-trade"
import { Stamp } from "@/components/receipts"
import { Skeleton } from "@/components/ui/skeleton"
import { useLive } from "@/hooks/use-live"
import { ago, callsADay, pct, price, tradeReturnPct, usd, type Call, type Day, type Stats, type Trade } from "@/lib/data"
import { cn } from "@/lib/utils"

const label = "font-mono text-[0.625rem] tracking-wider text-muted-foreground uppercase"

/** What an open trade is up or down right now, in dollars. */
export function openPnl(t: Trade): number | null {
  const move = tradeReturnPct(t)
  return move == null ? null : (t.sizeUsd * move) / 100
}

function xLink(t: { handle: string; callId: string }) {
  return `https://x.com/${t.handle}/status/${t.callId}`
}

/** The one line from the fund manager's reply: the short reason, or the verdict's first sentence. */
function replyLine(call: Call | null | undefined): string | null {
  if (!call) return null
  if (call.reason) return call.reason
  const v = call.verdict ?? ""
  const first = v.match(/^.*?[.!?](\s|$)/)?.[0] ?? v
  return first.trim() || null
}

// ---------------------------------------------------------------- 1. Scoreboard

/** Realised profit over time: one step per closed trade, from zero. */
function ProfitCurve({ closed, total }: { closed: Trade[]; total: number }) {
  const points = useMemo(() => {
    let sum = 0
    const pts = [{ t: closed[0]?.openedAt ?? 0, v: 0 }]
    for (const tr of closed) {
      sum += tr.pnlUsd ?? 0
      pts.push({ t: tr.closedAt ?? tr.openedAt, v: sum })
    }
    return pts
  }, [closed])
  if (points.length < 2) {
    return (
      <div className="relative mt-4 h-20 sm:h-24">
        <div className="absolute inset-x-0 top-1/2 border-t border-dashed border-input" />
        <p className="absolute inset-x-0 top-1/2 mt-2 text-center text-xs text-muted-foreground">The curve starts with the first closed trade.</p>
      </div>
    )
  }
  const end = { t: Math.max(points[points.length - 1].t, Math.floor(Date.now() / 1000)), v: total }
  const all = [...points, end]
  const t0 = all[0].t
  const span = Math.max(1, end.t - t0)
  const lo = Math.min(0, ...all.map((p) => p.v))
  const hi = Math.max(0, ...all.map((p) => p.v))
  const pad = (hi - lo) * 0.12 || 1
  const x = (t: number) => ((t - t0) / span) * 100
  const y = (v: number) => ((hi + pad - v) / (hi - lo + 2 * pad)) * 100
  // Steps: realised profit only changes when a trade closes.
  let d = `M0 ${y(0).toFixed(2)}`
  for (const p of all.slice(1)) d += ` H${x(p.t).toFixed(2)} V${y(p.v).toFixed(2)}`
  const zero = y(0)
  const up = total >= 0
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="mt-4 h-20 w-full overflow-visible sm:h-24" role="img" aria-label="Realised profit over time">
      <path d={`${d} H100 V${zero} H0 Z`} className={up ? "fill-success/15" : "fill-destructive/15"} />
      <line x1="0" x2="100" y1={zero} y2={zero} vectorEffect="non-scaling-stroke" strokeDasharray="3 4" className="stroke-input" strokeWidth="1" />
      <path d={d} fill="none" vectorEffect="non-scaling-stroke" strokeWidth="2" strokeLinejoin="round" className={up ? "stroke-success" : "stroke-destructive"} />
    </svg>
  )
}

function Small({ name, children, tone }: { name: string; children: ReactNode; tone?: string }) {
  return (
    <div className="min-w-0">
      <div className={label}>{name}</div>
      <div className={cn("mt-0.5 truncate font-mono text-lg font-medium tabular-nums", tone)}>{children}</div>
    </div>
  )
}

export function Scoreboard({ stats, open, loading }: { stats: Stats | null | undefined; open: Trade[]; loading: boolean }) {
  const closed = useLive<Trade[]>("trades", { filter: { status: "closed" }, sort: { closedAt: 1 }, limit: 500 })
  const days = useLive<Day[]>("days", { filter: { botId: "official" }, sort: { day: -1 }, limit: 7 })
  const realised = stats?.realisedUsd ?? 0
  const openSum = open.reduce((s, t) => s + (openPnl(t) ?? 0), 0)
  const wins = stats?.wins ?? 0
  const decided = wins + (stats?.losses ?? 0)
  const today = callsADay(days.data).today
  const tone = (v: number) => (v > 0 ? "text-success" : v < 0 ? "text-destructive" : undefined)
  return (
    <div className="rounded-md border bg-card px-4 pt-4 pb-5 sm:px-6">
      <div className={label}>Realised profit</div>
      {loading ? (
        <Skeleton className="mt-2 h-16 w-48" />
      ) : (
        <div className={cn("font-mono text-6xl leading-none font-medium tracking-tight tabular-nums sm:text-8xl", tone(realised))}>{usd(realised, realised !== 0)}</div>
      )}
      <ProfitCurve closed={closed.data ?? []} total={realised} />
      <div className="perforated mt-4 grid grid-cols-2 gap-x-4 gap-y-4 pt-4 sm:grid-cols-4">
        <Small name="In open trades" tone={tone(openSum)}>
          {open.length ? usd(openSum, true) : "-"}
        </Small>
        <Small name="Paid to callers">{usd(stats?.paidUsd ?? 0)}</Small>
        <Small name="Trades won">{decided ? `${wins} of ${decided}` : "-"}</Small>
        <Small name="Calls today">{today}</Small>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- 2. Open trades as receipts

/** A row that scrolls sideways with snap: swipe on a phone, arrows on a desktop. Copes with any number of cards. */
export function Rail({ children, count }: { children: ReactNode; count: number }) {
  const ref = useRef<HTMLDivElement>(null)
  const [edge, setEdge] = useState({ left: false, right: false })
  const measure = useCallback(() => {
    const el = ref.current
    if (!el) return
    setEdge({ left: el.scrollLeft > 4, right: el.scrollLeft + el.clientWidth < el.scrollWidth - 4 })
  }, [])
  useEffect(() => {
    measure()
    const el = ref.current
    if (!el) return
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [measure, count])
  const go = (dir: number) => ref.current?.scrollBy({ left: dir * ref.current.clientWidth * 0.9, behavior: "smooth" })
  const arrow = "absolute top-1/2 z-10 hidden size-9 -translate-y-1/2 items-center justify-center rounded-full border bg-background shadow-sm hover:bg-muted sm:flex"
  return (
    <div className="relative">
      <div ref={ref} onScroll={measure} className="no-scrollbar -mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto overscroll-x-contain px-4 pb-1 sm:mx-0 sm:scroll-px-0 sm:px-0">
        {children}
      </div>
      {edge.left ? (
        <button type="button" aria-label="Previous" onClick={() => go(-1)} className={cn(arrow, "-left-4")}>
          <ChevronLeft className="size-4" />
        </button>
      ) : null}
      {edge.right ? (
        <button type="button" aria-label="Next" onClick={() => go(1)} className={cn(arrow, "-right-4")}>
          <ChevronRight className="size-4" />
        </button>
      ) : null}
    </div>
  )
}

function Fact({ name, children, tone }: { name: string; children: ReactNode; tone?: string }) {
  return (
    <div>
      <div className={label}>{name}</div>
      <div className={cn("mt-0.5 font-mono text-sm font-medium tabular-nums", tone)}>{children}</div>
    </div>
  )
}

/** One trade as a receipt in the logo's style: who called it, which way, the price line, the money, the stamp and the reply line. */
export function TradeTicket({ trade, single }: { trade: Trade; single?: boolean }) {
  const call = useLive<Call>(`calls/${trade.callId}`)
  const open = trade.status === "open"
  const move = tradeReturnPct(trade)
  const pnl = open ? openPnl(trade) : (trade.pnlUsd ?? 0)
  const tone = pnl == null || pnl === 0 ? "text-muted-foreground" : pnl > 0 ? "text-success" : "text-destructive"
  const paid = trade.payoutUsd ?? 0
  const line = replyLine(call.data)
  return (
    <article className={cn("torn grid shrink-0 snap-start content-start gap-3 rounded-t-md border border-b-0 bg-card px-4 pt-4 pb-7", single ? "w-full sm:w-[26rem]" : "w-[min(86vw,24rem)]")}>
      <div className="flex items-center justify-between font-mono text-[0.625rem] tracking-widest text-muted-foreground uppercase">
        <span className="flex items-center gap-1.5">
          <img src="/favicon.svg" alt="" className="size-4" />
          Shill Me receipt
        </span>
        <span>{open ? "Opened " + ago(trade.openedAt) : "Closed " + ago(trade.closedAt)}</span>
      </div>

      <div className="perforated flex items-center gap-3 pt-3">
        <CallerFace handle={trade.handle} />
        <div className="min-w-0 flex-1">
          <a href={xLink(trade)} target="_blank" rel="noreferrer" className="block truncate font-medium underline-offset-4 hover:underline">
            @{trade.handle}
          </a>
          <div className="font-mono text-sm">
            <span className="font-semibold uppercase">{trade.direction}</span> <span className="font-semibold">{trade.token}</span>{" "}
            <span className="text-muted-foreground">· {usd(trade.sizeUsd)}</span>
          </div>
        </div>
        <Link to={`/calls/${trade.callId}`} aria-label="Open this call" className="shrink-0">
          {open ? <Stamp tone="live">Open</Stamp> : (trade.pnlUsd ?? 0) > 0 ? <Stamp tone="good">Win</Stamp> : <Stamp tone="bad">Loss</Stamp>}
        </Link>
      </div>

      <PriceChart trade={trade} className="h-28 sm:h-28" />

      <div className="flex items-end justify-between gap-3">
        <div>
          <div className={label}>{open ? "So far" : (trade.pnlUsd ?? 0) >= 0 ? "Profit" : "Loss"}</div>
          <div key={String(pnl)} className={cn("font-mono text-3xl leading-none font-medium tabular-nums motion-safe:animate-[tick_0.7s_ease-out]", tone)}>
            {usd(pnl, true)}
          </div>
        </div>
        <div className={cn("font-mono text-base font-medium tabular-nums", tone)}>{pct(move)}</div>
      </div>

      <div className="perforated grid grid-cols-3 gap-x-3 gap-y-3 pt-3">
        <Fact name="Entry">{price(trade.entryPrice)}</Fact>
        {open ? <Fact name="Stop">{price(trade.stop)}</Fact> : <Fact name="Exit">{price(trade.exitPrice)}</Fact>}
        {open ? (
          <Fact name="Time left">
            <TimeLeft deadline={trade.deadline} />
          </Fact>
        ) : (
          <Fact name="Caller paid" tone={paid > 0 ? "text-success" : undefined}>
            {usd(paid)}
          </Fact>
        )}
      </div>

      {line ? (
        <div className="perforated pt-3">
          <div className={label}>The fund manager said</div>
          <p className="mt-1 line-clamp-3 text-sm leading-snug text-pretty">{line}</p>
        </div>
      ) : null}
    </article>
  )
}

// ---------------------------------------------------------------- 3. All calls

export type Filter = "all" | "open" | "win" | "loss" | "passed"
const FILTERS: [Filter, string][] = [
  ["all", "All"],
  ["open", "Open"],
  ["win", "Win"],
  ["loss", "Loss"],
  ["passed", "Passed"],
]
const PAGE = 20

function rowStamp(call: Call | null, trade: Trade | null | undefined) {
  if (trade?.status === "closed") return (trade.pnlUsd ?? 0) > 0 ? <Stamp tone="good">Win</Stamp> : <Stamp tone="bad">Loss</Stamp>
  if (trade?.status === "open" || call?.status === "taken") return <Stamp tone="live">Open</Stamp>
  if (call?.status === "dropped") return <Stamp tone="quiet">Passed</Stamp>
  return <Stamp tone="quiet">In review</Stamp>
}

function Row({ handle, callId, token, direction, at, trade, call }: { handle: string; callId: string; token?: string | null; direction?: string | null; at?: number | null; trade?: Trade | null; call: Call | null }) {
  const pnl = trade ? (trade.status === "closed" ? (trade.pnlUsd ?? 0) : openPnl(trade)) : null
  const tone = pnl == null || pnl === 0 ? "text-muted-foreground" : pnl > 0 ? "text-success" : "text-destructive"
  return (
    <li className="border-b border-dashed border-input last:border-b-0">
      <Link to={`/calls/${callId}`} className="flex h-16 items-center gap-3 px-3 hover:bg-muted/50 sm:px-4">
        <CallerFace handle={handle} small />
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm">
            <span className="font-medium">@{handle}</span> <span className="font-mono text-xs uppercase">{direction ?? "?"}</span>{" "}
            <span className="font-mono text-xs font-semibold">{token ?? "?"}</span>
          </div>
          <div className="truncate font-mono text-[0.6875rem] text-muted-foreground tabular-nums">
            {trade ? `${usd(trade.sizeUsd)} · ${pct(tradeReturnPct(trade))}` : "No trade"} · {ago(at)}
          </div>
        </div>
        {pnl != null ? <span className={cn("hidden font-mono text-sm font-medium tabular-nums min-[380px]:inline", tone)}>{usd(pnl, true)}</span> : null}
        <span className="shrink-0">{rowStamp(call, trade)}</span>
      </Link>
    </li>
  )
}

/** Every call in a box of fixed height: about five rows show, the rest scroll inside it and load as you go. */
export function CallsFeed({ byCall }: { byCall: Map<string, Trade> }) {
  const [filter, setFilter] = useState<Filter>("all")
  const [limit, setLimit] = useState(PAGE)
  const tradeMode = filter === "win" || filter === "loss"
  const callFilter = filter === "open" ? { status: "taken" } : filter === "passed" ? { status: "dropped" } : undefined
  const calls = useLive<Call[]>(tradeMode ? null : "calls", { ...(callFilter ? { filter: callFilter } : {}), sort: { createdAt: -1 }, limit })
  const trades = useLive<Trade[]>(tradeMode ? "trades" : null, { filter: { status: "closed" }, sort: { closedAt: -1 }, limit })
  const box = useRef<HTMLDivElement>(null)

  const rawCount = tradeMode ? (trades.data?.length ?? 0) : (calls.data?.length ?? 0)
  const more = rawCount >= limit
  const shownTrades = useMemo(
    () => (trades.data ?? []).filter((t) => (filter === "win" ? (t.pnlUsd ?? 0) > 0 : (t.pnlUsd ?? 0) <= 0)),
    [trades.data, filter]
  )
  const shown = tradeMode ? shownTrades.length : rawCount
  const loading = tradeMode ? trades.loading : calls.loading
  const error = tradeMode ? trades.error : calls.error

  const pick = (f: Filter) => {
    setFilter(f)
    setLimit(PAGE)
    box.current?.scrollTo({ top: 0 })
  }
  const onScroll = () => {
    const el = box.current
    if (el && more && !loading && el.scrollTop + el.clientHeight > el.scrollHeight - 160) setLimit((n) => n + PAGE)
  }
  // Win and loss are split from closed trades here, so fetch further when a page holds too few to fill the box.
  useEffect(() => {
    if (tradeMode && more && !loading && shown < 6) setLimit((n) => n + PAGE * 2)
  }, [tradeMode, more, loading, shown])

  return (
    <div>
      <div className="mb-2 flex gap-1.5 overflow-x-auto no-scrollbar" role="tablist" aria-label="Filter calls">
        {FILTERS.map(([key, name]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={filter === key}
            onClick={() => pick(key)}
            className={cn(
              "shrink-0 rounded-full border px-3 py-1 font-mono text-xs tracking-wider uppercase",
              filter === key ? "border-foreground bg-foreground text-background" : "border-input text-muted-foreground hover:text-foreground"
            )}
          >
            {name}
          </button>
        ))}
      </div>
      <div ref={box} onScroll={onScroll} className="max-h-[21rem] overflow-y-auto overscroll-contain rounded-md border bg-card">
        {loading && !shown ? (
          <div className="grid gap-2 p-3">
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : error ? (
          <p className="px-4 py-6 text-center text-sm text-muted-foreground">This did not load. Check your connection and reload the page.</p>
        ) : !shown ? (
          <p className="px-4 py-6 text-center text-sm text-muted-foreground">{filter === "all" ? "No calls yet." : "None here yet."}</p>
        ) : (
          <ul>
            {tradeMode
              ? shownTrades.map((t) => <Row key={t.id} handle={t.handle} callId={t.callId} token={t.token} direction={t.direction} at={t.closedAt} trade={t} call={null} />)
              : (calls.data ?? []).map((c) => (
                  <Row key={c.id} handle={c.handle} callId={c.id} token={c.token} direction={c.direction} at={c.createdAt} trade={byCall.get(c.id)} call={c} />
                ))}
            {more ? <li className="py-3 text-center font-mono text-[0.625rem] tracking-wider text-muted-foreground uppercase">Loading more</li> : null}
          </ul>
        )}
      </div>
    </div>
  )
}

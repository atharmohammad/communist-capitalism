import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { Link } from "react-router"

import { CallerFace, PriceChart, TimeLeft } from "@/components/live-trade"
import { Stamp } from "@/components/receipts"
import { Skeleton } from "@/components/ui/skeleton"
import { useLive } from "@/hooks/use-live"
import { BOT_HANDLE, ago, callsADay, leverageLabel, pct, price, tradePoints, tradeReturnPct, usd, type Call, type Day, type Stats, type Trade } from "@/lib/data"
import { callersHalf, gainPct, points } from "@/lib/shares"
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

type Pt = { t: number; v: number }
type CloseDot = { t: number; v: number; token: string; pnl: number }

/** A trade's profit or loss at a price, in dollars. */
function pnlAt(t: Trade, p: number): number {
  const move = tradeReturnPct(t, p)
  return move == null ? 0 : (t.sizeUsd * move) / 100
}

/**
 * Unrealised profit or loss over time: at each moment, the sum over the trades open at that moment, from the prices
 * the watcher saved. A trade counts from its open to its close; at the close its result leaves the line (a step) and
 * a dot marks it.
 */
export function unrealisedSeries(trades: Trade[]): { line: Pt[]; dots: CloseDot[] } {
  const tracks = trades.map((tr) => {
    const pts = tradePoints(tr).map((pt) => ({ t: tr.openedAt + pt.s, v: pnlAt(tr, pt.p) }))
    const end = tr.status === "closed" ? (tr.closedAt ?? pts[pts.length - 1]?.t ?? tr.openedAt) : null
    // A closed trade ends on its recorded result, not on the last saved price.
    if (end != null && pts.length) pts[pts.length - 1] = { t: end, v: tr.pnlUsd ?? pts[pts.length - 1].v }
    return { tr, pts, end }
  })
  const times = [...new Set(tracks.flatMap((k) => k.pts.map((p) => p.t)))].sort((x, y) => x - y)
  const idx = tracks.map(() => -1)
  const line: Pt[] = []
  const dots: CloseDot[] = []
  for (const time of times) {
    let before = 0
    let after = 0
    const closing: typeof tracks = []
    tracks.forEach((k, i) => {
      while (idx[i] + 1 < k.pts.length && k.pts[idx[i] + 1].t <= time) idx[i] += 1
      if (idx[i] < 0) return
      const v = k.pts[idx[i]].v
      if (k.end == null || time < k.end) {
        before += v
        after += v
      } else if (time === k.end) {
        before += v
        closing.push(k)
      }
    })
    line.push({ t: time, v: before })
    if (closing.length) {
      for (const k of closing) dots.push({ t: time, v: before, token: k.tr.token, pnl: k.tr.pnlUsd ?? 0 })
      line.push({ t: time, v: after })
    }
  }
  return { line, dots }
}

/**
 * The scoreboard's line: unrealised profit or loss over time. Dotted and moving while anything is open; each close is
 * a dot that names the token and its result on hover or tap. With nothing open it holds at zero up to now.
 */
function PnlCurve({ closed, open }: { closed: Trade[]; open: Trade[] }) {
  const { line, dots } = useMemo(() => unrealisedSeries([...closed, ...open]), [closed, open])
  const [tip, setTip] = useState<number | null>(null)
  const now = Math.floor(Date.now() / 1000)
  if (line.length < 2) {
    return (
      <div className="relative h-[110px] sm:h-[150px]">
        <div className="absolute inset-x-0 top-1/2 border-t border-dashed border-input" />
        <p className="absolute inset-x-0 top-1/2 mt-1.5 text-center text-xs text-muted-foreground">The line starts with the first trade.</p>
      </div>
    )
  }
  const last = line[line.length - 1]
  const pts = open.length ? line : [...line, { t: Math.max(now, last.t), v: last.v }]
  const t0 = pts[0].t
  const t1 = Math.max(now, pts[pts.length - 1].t)
  const span = Math.max(1, t1 - t0)
  const lo = Math.min(0, ...pts.map((p) => p.v))
  const hi = Math.max(0, ...pts.map((p) => p.v))
  const pad = (hi - lo) * 0.14 || 0.01
  const x = (t: number) => ((t - t0) / span) * 100
  const y = (v: number) => ((hi + pad - v) / (hi - lo + 2 * pad)) * 100
  const d = "M" + pts.map((p) => `${x(p.t).toFixed(2)} ${y(p.v).toFixed(2)}`).join(" L")
  const lastV = pts[pts.length - 1].v
  // The soft fill runs from the line to the zero line.
  const area = `${d} L${x(pts[pts.length - 1].t).toFixed(2)} ${y(0).toFixed(2)} L${x(pts[0].t).toFixed(2)} ${y(0).toFixed(2)} Z`
  const paint = open.length ? (lastV >= 0 ? "var(--success)" : "var(--destructive)") : "var(--muted-foreground)"
  const shown = tip != null ? dots[tip] : null
  return (
    <div className="relative h-[110px] sm:h-[150px]" onMouseLeave={() => setTip(null)}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="h-full w-full overflow-visible" role="img" aria-label="Unrealised profit or loss over time">
        <line x1="0" x2="100" y1={y(0)} y2={y(0)} vectorEffect="non-scaling-stroke" strokeDasharray="3 4" className="stroke-input" strokeWidth="1" />
        <path d={area} stroke="none" style={{ fill: paint, opacity: 0.1 }} />
        <path d={d} fill="none" vectorEffect="non-scaling-stroke" strokeWidth="2" strokeLinejoin="round" style={{ stroke: paint }} />
      </svg>
      {dots.map((dot, i) => (
        <button
          key={i}
          type="button"
          aria-label={`${dot.token} closed ${usd(dot.pnl, true)}`}
          onMouseEnter={() => setTip(i)}
          onFocus={() => setTip(i)}
          onBlur={() => setTip(null)}
          onClick={() => setTip((cur) => (cur === i ? null : i))}
          className="absolute flex size-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center"
          style={{ left: `${x(dot.t)}%`, top: `${y(dot.v)}%` }}
        >
          <span className={cn("size-2.5 rounded-full border-2 border-card", dot.pnl > 0 ? "bg-success" : dot.pnl < 0 ? "bg-destructive" : "bg-muted-foreground")} />
        </button>
      ))}
      {shown ? (
        <div
          role="status"
          className="pointer-events-none absolute z-10 -translate-y-full rounded border bg-background px-2 py-1 font-mono text-[0.6875rem] whitespace-nowrap shadow-sm"
          style={{
            top: `calc(${y(shown.v)}% - 0.5rem)`,
            ...(x(shown.t) > 60 ? { right: `${100 - x(shown.t)}%` } : { left: `${x(shown.t)}%` }),
          }}
        >
          <span className="font-semibold">{shown.token}</span> closed{" "}
          <span className={shown.pnl > 0 ? "text-success" : shown.pnl < 0 ? "text-destructive" : undefined}>{usd(shown.pnl, true)}</span>
          <span className="text-muted-foreground"> · moved to realised</span>
        </div>
      ) : null}
      {open.length ? (
        <span
          className="absolute size-2 -translate-x-1/2 -translate-y-1/2 animate-pulse rounded-full bg-current"
          style={{ left: `${x(pts[pts.length - 1].t)}%`, top: `${y(lastV)}%`, color: lastV >= 0 ? "var(--success)" : "var(--destructive)" }}
          aria-hidden
        />
      ) : null}
    </div>
  )
}

/** "checked 20s ago", ticking. */
function Checked({ at }: { at: number | null }) {
  const [, tick] = useState(0)
  useEffect(() => {
    const id = setInterval(() => tick((n) => n + 1), 5000)
    return () => clearInterval(id)
  }, [])
  if (!at) return null
  const s = Math.max(0, Math.floor(Date.now() / 1000) - at)
  return <>checked {s < 60 ? `${s}s` : s < 3600 ? `${Math.floor(s / 60)}m` : `${Math.floor(s / 3600)}h`} ago</>
}

function Small({ name, children, tone }: { name: string; children: ReactNode; tone?: string }) {
  return (
    <div className="min-w-0">
      <div className={label}>{name}</div>
      <div className={cn("mt-0.5 truncate font-mono text-base font-medium tabular-nums", tone)}>{children}</div>
    </div>
  )
}

/**
 * While anything is open, the big number is unrealised PnL: every open trade's profit or loss added up, live, and the
 * line is that figure over time. Realised profit is a small figure under it. Only with nothing open does realised
 * profit take the big spot, under its own label, with the past line kept.
 */
export function Scoreboard({ stats, open, loading }: { stats: Stats | null | undefined; open: Trade[]; loading: boolean }) {
  // The newest closed trades carry the line's past; read oldest first for drawing.
  const closedLive = useLive<Trade[]>("trades", { filter: { status: "closed" }, sort: { closedAt: -1 }, limit: 100 })
  const closed = useMemo(() => [...(closedLive.data ?? [])].reverse(), [closedLive.data])
  const days = useLive<Day[]>("days", { filter: { botId: "official" }, sort: { day: -1 }, limit: 7 })
  const realised = stats?.realisedUsd ?? 0
  const openSum = open.reduce((s, t) => s + (openPnl(t) ?? 0), 0)
  const wins = stats?.wins ?? 0
  const decided = wins + (stats?.losses ?? 0)
  const today = callsADay(days.data).today
  const tone = (v: number) => (v > 0 ? "text-success" : v < 0 ? "text-destructive" : undefined)
  const liveMode = open.length > 0
  const big = liveMode ? openSum : realised
  const checkedAt = open.reduce<number | null>((m, t) => (t.lastCheckedAt && (!m || t.lastCheckedAt > m) ? t.lastCheckedAt : m), null)
  const openSize = open.reduce((sum, t) => sum + (t.sizeUsd ?? 0), 0)
  const openMove = openSize ? (openSum / openSize) * 100 : null
  return (
    <div className="rounded-md border bg-card px-4 py-4 sm:px-6 sm:py-5">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
        <div>
          <div className={cn(label, "flex flex-wrap items-center gap-x-2")}>
            <span>{liveMode ? "Unrealised PnL, live" : "Realised profit"}</span>
            {liveMode ? (
              <span className="normal-case tracking-normal">
                · <Checked at={checkedAt} />
              </span>
            ) : null}
          </div>
          {loading ? (
            <Skeleton className="mt-2 h-16 w-56 sm:h-20" />
          ) : (
            <div className={cn("mt-1 font-mono text-[3.75rem] leading-none font-medium tracking-tight tabular-nums sm:text-[5.25rem]", tone(big))}>{usd(big, big !== 0)}</div>
          )}
        </div>
        <div className="font-mono text-sm sm:pt-1 sm:text-right">
          {liveMode ? (
            <>
              <div className="text-muted-foreground">
                On {usd(openSize)} in {open.length} open {open.length === 1 ? "trade" : "trades"}
              </div>
              <div className={cn("mt-0.5 text-xl font-medium tabular-nums", tone(openSum))}>{pct(openMove)}</div>
            </>
          ) : (
            <div className="text-muted-foreground">Nothing is open now</div>
          )}
        </div>
      </div>
      <div className="mt-3">
        <PnlCurve closed={closed} open={open} />
        {!liveMode && closed.length ? <p className="mt-1 text-right text-[0.6875rem] text-muted-foreground">Unrealised PnL while trades were open.</p> : null}
      </div>
      <div className="perforated mt-4 grid grid-cols-2 gap-x-4 gap-y-2 pt-3 sm:grid-cols-4">
        <Small name="Realised profit" tone={liveMode ? tone(realised) : undefined}>
          {usd(realised, realised !== 0)}
        </Small>
        <Small name="Callers' half today">{usd(callersHalf(stats))}</Small>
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
  // Sold on chain, result not written yet: no stop, no clock, no live figure. The last price seen stands until the result lands.
  const closing = trade.status === "closing"
  const move = tradeReturnPct(trade)
  const pnl = open || closing ? openPnl(trade) : (trade.pnlUsd ?? 0)
  const tone = pnl == null || pnl === 0 ? "text-muted-foreground" : pnl > 0 ? "text-success" : "text-destructive"
  const added = Math.max(0, gainPct(trade) ?? 0)
  const lev = leverageLabel(trade)
  const line = replyLine(call.data)
  return (
    <article className={cn("torn grid shrink-0 snap-start content-start gap-3 rounded-t-md border border-b-0 bg-card px-4 pt-4 pb-7", single ? "w-full sm:w-[26rem]" : "w-[min(86vw,24rem)]")}>
      <div className="flex items-center justify-between font-mono text-[0.625rem] tracking-widest text-muted-foreground uppercase">
        <span className="flex items-center gap-1.5">
          <img src="/favicon.svg" alt="" className="size-4" />
          Communist Capitalism receipt
        </span>
        <span>{open ? "Opened " + ago(trade.openedAt) : closing ? "Sold " + (ago(trade.soldAt) || "just now") : "Closed " + ago(trade.closedAt)}</span>
      </div>

      <div className="perforated flex items-center gap-3 pt-3">
        <CallerFace handle={trade.handle} />
        <div className="min-w-0 flex-1">
          <a href={xLink(trade)} target="_blank" rel="noreferrer" className="block truncate font-medium underline-offset-4 hover:underline">
            @{trade.handle}
          </a>
          <div className="font-mono text-sm">
            <span className="font-semibold uppercase">{trade.direction}</span> <span className="font-semibold">{trade.token}</span>{" "}
            <span className="text-muted-foreground">
              · {usd(trade.sizeUsd)}
              {lev ? ` at ${lev}` : ""}
            </span>
          </div>
        </div>
        <Link to={`/calls/${trade.callId}`} aria-label="Open this call" className="shrink-0">
          {open ? <Stamp tone="live">Open</Stamp> : closing ? <Stamp tone="quiet">Closing</Stamp> : (trade.pnlUsd ?? 0) > 0 ? <Stamp tone="good">Win</Stamp> : <Stamp tone="bad">Loss</Stamp>}
        </Link>
      </div>

      <PriceChart trade={trade} className="h-28 sm:h-28" />

      <div className="flex items-end justify-between gap-3">
        <div>
          <div className={label}>{open ? "So far" : closing ? "Sold. At the last price seen" : (trade.pnlUsd ?? 0) >= 0 ? "Profit" : "Loss"}</div>
          <div key={String(pnl)} className={cn("font-mono text-3xl leading-none font-medium tabular-nums motion-safe:animate-[tick_0.7s_ease-out]", tone)}>
            {usd(pnl, true)}
          </div>
        </div>
        <div className={cn("font-mono text-base font-medium tabular-nums", tone)}>{pct(move)}</div>
      </div>

      <div className="perforated grid grid-cols-3 gap-x-3 gap-y-3 pt-3">
        <Fact name="Entry">{price(trade.entryPrice)}</Fact>
        {open ? <Fact name="Stop">{price(trade.stop)}</Fact> : closing ? <Fact name="Exit">Counting</Fact> : <Fact name="Exit">{price(trade.exitPrice)}</Fact>}
        {closing ? (
          <Fact name="Result">In a moment</Fact>
        ) : open ? (
          <Fact name="Time left">
            <TimeLeft deadline={trade.deadline} />
          </Fact>
        ) : (
          <Fact name="Caller's score" tone={added > 0 ? "text-success" : undefined}>
            {added > 0 ? points(added) : "+0"}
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
  if (trade?.status === "closing") return <Stamp tone="quiet">Closing</Stamp>
  if (trade?.status === "open" || call?.status === "taken") return <Stamp tone="live">Open</Stamp>
  if (call?.status === "dropped") return <Stamp tone="quiet">Passed</Stamp>
  if (call?.status === "closed") return <Stamp tone="quiet">Closed</Stamp>
  return <Stamp tone="quiet">In review</Stamp>
}

const LONG_CALL = 180

/**
 * The caller's own words, as plain text: the bot's tag dropped from the front, the token's name in place of a long
 * address, white space folded. Their text is never rendered as markup or a link.
 */
export function callWords(call: Call | null | undefined): string {
  if (!call?.text) return ""
  let words = call.text
  if (call.mint && call.token) words = words.split(call.mint).join(call.token)
  words = words.replace(/[1-9A-HJ-NP-Za-km-z]{32,44}/g, (addr) => `${addr.slice(0, 4)}…${addr.slice(-4)}`)
  return words.replace(/^(\s*@\w+)+\s*/, "").replace(/\s+/g, " ").trim()
}

function BotSays({ handle, text, tag }: { handle: string; text: string; tag?: string }) {
  return (
    <div className="mt-2.5 flex gap-2.5">
      <img src="/favicon.svg" alt="" className="mt-0.5 size-7 shrink-0 rounded-full border bg-background p-1" />
      <div className="min-w-0 flex-1">
        <div className="text-xs">
          <span className="font-medium">@{handle}</span>
          {tag ? <span className="ml-1.5 font-mono text-[0.625rem] tracking-wider text-muted-foreground uppercase">{tag}</span> : null}
        </div>
        <p className="mt-0.5 text-[0.9375rem] leading-snug break-words whitespace-pre-line text-pretty">{text}</p>
      </div>
    </div>
  )
}

/** One call as a small thread: the caller's words, then the reply the fund manager posted on X, then its reply at the close. */
function Thread({ callId, handle, trade, call: given }: { callId: string; handle: string; trade?: Trade | null; call: Call | null }) {
  const fetched = useLive<Call>(given ? null : `calls/${callId}`)
  const call = given ?? fetched.data ?? null
  const [all, setAll] = useState(false)
  const pnl = trade ? (trade.status === "closed" ? (trade.pnlUsd ?? 0) : openPnl(trade)) : null
  const tone = pnl == null || pnl === 0 ? "text-muted-foreground" : pnl > 0 ? "text-success" : "text-destructive"
  const words = callWords(call) || [call?.direction ?? trade?.direction, call?.token ?? trade?.token].filter(Boolean).join(" ")
  const long = words.length > LONG_CALL
  const reply = call?.replyText?.trim() || null
  const closing = call?.closeReplyText?.trim() || null
  const xPost = closing && call?.closeReplyId ? call.closeReplyId : (call?.replyId ?? null)
  const xUrl = xPost ? `https://x.com/${BOT_HANDLE}/status/${xPost}` : `https://x.com/${handle}/status/${callId}`
  return (
    <li className="border-b border-dashed border-input px-3 py-3 last:border-b-0 sm:px-4">
      <div className="flex gap-2.5">
        <CallerFace handle={handle} small />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 truncate text-sm">
              <span className="font-medium">@{handle}</span> <span className="font-mono text-[0.6875rem] text-muted-foreground">· {ago(call?.createdAt ?? trade?.openedAt)}</span>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {pnl != null ? <span className={cn("font-mono text-sm font-medium tabular-nums", tone)}>{usd(pnl, true)}</span> : null}
              <Link to={`/calls/${callId}`} aria-label="Open this call">
                {rowStamp(call, trade)}
              </Link>
            </div>
          </div>
          <p className="mt-0.5 text-sm leading-snug break-words text-muted-foreground">
            {long && !all ? words.slice(0, LONG_CALL).trimEnd() + "… " : words}
            {long ? (
              <button type="button" onClick={() => setAll((v) => !v)} className="ml-1 font-medium text-foreground underline underline-offset-2">
                {all ? "less" : "more"}
              </button>
            ) : null}
          </p>
          {reply ? <BotSays handle={BOT_HANDLE} text={reply} /> : null}
          {closing ? <BotSays handle={BOT_HANDLE} text={closing} tag="at the close" /> : null}
          <a href={xUrl} target="_blank" rel="noreferrer" className="mt-2 inline-block font-mono text-[0.6875rem] tracking-wider text-muted-foreground uppercase underline-offset-4 hover:text-foreground hover:underline">
            View on X
          </a>
        </div>
      </div>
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
      <div ref={box} onScroll={onScroll} className="max-h-[26.25rem] overflow-y-auto overscroll-contain rounded-md border bg-card">
        {loading && !shown ? (
          <div className="grid gap-2 p-3">
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="h-24 w-full" />
            ))}
          </div>
        ) : error ? (
          <p className="px-4 py-6 text-center text-sm text-muted-foreground">This did not load. Check your connection and reload the page.</p>
        ) : !shown ? (
          <p className="px-4 py-6 text-center text-sm text-muted-foreground">{filter === "all" ? "No calls yet." : "None here yet."}</p>
        ) : (
          <ul>
            {tradeMode
              ? shownTrades.map((t) => <Thread key={t.id} callId={t.callId} handle={t.handle} trade={t} call={null} />)
              : (calls.data ?? []).map((c) => <Thread key={c.id} callId={c.id} handle={c.handle} trade={byCall.get(c.id)} call={c} />)}
            {more ? <li className="py-3 text-center font-mono text-[0.625rem] tracking-wider text-muted-foreground uppercase">Loading more</li> : null}
          </ul>
        )}
      </div>
    </div>
  )
}

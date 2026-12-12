import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { Link } from "react-router"

import { CallerFace, PriceChart, TimeLeft } from "@/components/live-trade"
import { Stamp } from "@/components/receipts"
import { Skeleton } from "@/components/ui/skeleton"
import { useLive } from "@/hooks/use-live"
import { BOT_HANDLE, ago, leverageLabel, pct, price, tradePoints, tradeReturnPct, usd, type Call, type Trade } from "@/lib/data"
import { gainPct, points } from "@/lib/shares"
import { cn } from "@/lib/utils"

const label = "text-[0.6875rem] font-bold tracking-wide text-muted-foreground uppercase"

/** What an open trade is up or down right now, in dollars. */
export function openPnl(t: Trade): number | null {
  const move = tradeReturnPct(t)
  return move == null ? null : (t.sizeUsd * move) / 100
}

function xLink(t: { handle: string; callId: string }) {
  return `https://x.com/${t.handle}/status/${t.callId}`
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
  const arrow = "absolute top-1/2 z-10 hidden size-9 -translate-y-1/2 items-center justify-center border-2 border-foreground bg-card hover:bg-primary hover:text-primary-foreground sm:flex"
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

/** One trade as a short card: who called it, which way, the price line, the money and the stamp. */
export function TradeTicket({ trade, single }: { trade: Trade; single?: boolean }) {
  const open = trade.status === "open"
  // Sold on chain, result not written yet: no stop, no clock, no live figure. The last price seen stands until the result lands.
  const closing = trade.status === "closing"
  const move = tradeReturnPct(trade)
  const pnl = open || closing ? openPnl(trade) : (trade.pnlUsd ?? 0)
  const tone = pnl == null || pnl === 0 ? "text-muted-foreground" : pnl > 0 ? "text-success" : "text-destructive"
  const added = Math.max(0, gainPct(trade) ?? 0)
  const lev = leverageLabel(trade)
  return (
    <article className={cn("grid shrink-0 snap-start content-start gap-2.5 border-2 border-foreground bg-card px-3.5 py-3", single ? "w-[min(86vw,22rem)]" : "w-[min(82vw,20rem)]")}>
      <div className="flex items-center gap-2.5">
        <CallerFace handle={trade.handle} small />
        <div className="min-w-0 flex-1 leading-tight">
          <a href={xLink(trade)} target="_blank" rel="noreferrer" className="block truncate text-sm font-bold underline-offset-4 hover:underline">
            @{trade.handle}
          </a>
          <div className="truncate text-sm">
            <span className="font-bold uppercase">{trade.direction}</span> <span className="font-bold">{trade.token}</span>{" "}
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

      <PriceChart trade={trade} className="h-20 sm:h-20" />

      <div className="flex items-end justify-between gap-3 border-t-2 border-foreground pt-2">
        <div>
          <div className={label}>{open ? "So far" : closing ? "Sold. Last price seen" : (trade.pnlUsd ?? 0) >= 0 ? "Profit" : "Loss"}</div>
          <div key={String(pnl)} className={cn("font-heading text-3xl leading-none tabular-nums motion-safe:animate-[tick_0.7s_ease-out]", tone)}>
            {usd(pnl, true)} <span className="text-lg">{pct(move)}</span>
          </div>
        </div>
        <div className="text-right">
          <div className={label}>{open ? "Time left" : closing ? "Result" : "Caller's score"}</div>
          <div className={cn("text-sm font-bold tabular-nums", !open && !closing && added > 0 && "text-success")}>
            {open ? <TimeLeft deadline={trade.deadline} /> : closing ? "In a moment" : added > 0 ? points(added) : "+0"}
          </div>
        </div>
      </div>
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
  ["passed", "Denied"],
]
const PAGE = 20

function rowStamp(call: Call | null, trade: Trade | null | undefined) {
  if (trade?.status === "closed") return (trade.pnlUsd ?? 0) > 0 ? <Stamp tone="good">Win</Stamp> : <Stamp tone="bad">Loss</Stamp>
  if (trade?.status === "closing") return <Stamp tone="quiet">Closing</Stamp>
  if (trade?.status === "open" || call?.status === "taken") return <Stamp tone="live">Open</Stamp>
  // A call the fund manager refused.
  if (call?.status === "dropped") return <Stamp tone="bad">Denied</Stamp>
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
      <img src="/logo.png" alt="" width={28} height={28} className="mt-0.5 size-7 shrink-0 rounded-full object-cover" />
      <div className="min-w-0 flex-1">
        <div className="text-xs">
          <span className="font-bold">@{handle}</span>
          {tag ? <span className="ml-1.5 bg-foreground px-1 py-px text-[0.625rem] font-bold tracking-wide text-background uppercase">{tag}</span> : null}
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
    <li className="border-b-2 border-foreground px-3 py-3 last:border-b-0 sm:px-4">
      <div className="flex gap-2.5">
        <CallerFace handle={handle} small />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 truncate text-sm">
              <span className="font-bold">@{handle}</span> <span className="text-[0.6875rem] text-muted-foreground">· {ago(call?.createdAt ?? trade?.openedAt)}</span>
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
          {call?.thesisBy && call.thesisText ? (
            <p className="mt-1.5 border-l-2 border-foreground pl-2 text-xs leading-snug break-words text-muted-foreground">
              <span className="font-bold text-foreground">The thesis, from {call.thesisBy}:</span> {call.thesisText.replace(/\s+/g, " ").slice(0, 160)}
            </p>
          ) : null}
          {reply ? <BotSays handle={BOT_HANDLE} text={reply} /> : null}
          {closing ? <BotSays handle={BOT_HANDLE} text={closing} tag="at the close" /> : null}
          <a href={xUrl} target="_blank" rel="noreferrer" className="mt-2 inline-block text-[0.6875rem] font-bold tracking-wide uppercase underline underline-offset-4 hover:text-primary">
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
              "shrink-0 border-2 border-foreground px-3 pt-1 pb-0.5 font-heading text-sm tracking-wide uppercase",
              filter === key ? "bg-foreground text-background" : "bg-card hover:bg-primary hover:text-primary-foreground"
            )}
          >
            {name}
          </button>
        ))}
      </div>
      <div ref={box} onScroll={onScroll} className="max-h-[26.25rem] overflow-y-auto overscroll-contain border-2 border-foreground bg-card">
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

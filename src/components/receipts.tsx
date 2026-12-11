import type { ReactNode } from "react"
import { Link } from "react-router"

import { Skeleton } from "@/components/ui/skeleton"
import { ago, callsADay, marketFacts, pct, price, tradeReturnPct, usd, type Call, type Day, type Stats, type Trade } from "@/lib/data"
import { cn } from "@/lib/utils"

/** A rubber stamp: the verdict on a call or the result of a trade. Always a word, never color alone. */
export function Stamp({ tone, children }: { tone: "good" | "bad" | "quiet" | "live"; children: ReactNode }) {
  return (
    <span
      className={cn(
        "stamp",
        tone === "good" && "text-success",
        tone === "bad" && "text-destructive",
        tone === "quiet" && "text-muted-foreground",
        tone === "live" && "text-foreground"
      )}
    >
      {children}
    </span>
  )
}

function Line({ items }: { items: ReactNode[] }) {
  const shown = items.filter(Boolean)
  if (!shown.length) return null
  return (
    <div className="perforated flex flex-wrap gap-x-5 gap-y-1 pt-3 font-mono text-xs text-muted-foreground tabular-nums">
      {shown.map((item, i) => (
        <span key={i}>{item}</span>
      ))}
    </div>
  )
}

function Paper({ children, className }: { children: ReactNode; className?: string }) {
  return <article className={cn("grid gap-3 rounded-md border bg-card px-4 py-4 sm:px-5", className)}>{children}</article>
}

function Who({ handle, token, direction, when }: { handle: string; token?: string | null; direction?: string | null; when?: string }) {
  return (
    <div className="min-w-0">
      <div className="flex flex-wrap items-baseline gap-x-2">
        <Link to={`/callers/${handle}`} className="font-medium hover:underline">
          @{handle}
        </Link>
        {token ? (
          <span className="font-mono text-sm">
            {token} {direction}
          </span>
        ) : null}
      </div>
      {when ? <div className="text-xs text-muted-foreground">{when}</div> : null}
    </div>
  )
}

export function callStamp(call: Call, trade?: Trade | null) {
  if (trade?.status === "closing") return <Stamp tone="quiet">Closing</Stamp>
  if (trade?.status === "closed") {
    const pnl = trade.pnlUsd ?? 0
    // The result is written at the sale; the caller's share follows a moment later.
    if (pnl > 0 && trade.payoutUsd == null) return <Stamp tone="good">Win</Stamp>
    if (pnl > 0) return <Stamp tone="good">Paid {usd(trade.payoutUsd ?? 0)}</Stamp>
    return <Stamp tone="bad">Lost {usd(Math.abs(pnl))}</Stamp>
  }
  if (call.status === "taken") return <Stamp tone="live">Taken</Stamp>
  if (call.status === "dropped") return <Stamp tone="quiet">Dropped</Stamp>
  return <Stamp tone="quiet">In review</Stamp>
}

/** One call as a receipt: who called what, what the bot decided, and the numbers it decided on. */
export function CallReceipt({ call, trade }: { call: Call; trade?: Trade | null }) {
  const words = call.verdict || call.reason
  return (
    <Paper>
      <div className="flex items-start justify-between gap-3">
        <Who handle={call.handle} token={call.token} direction={call.direction} when={ago(call.createdAt)} />
        <Link to={`/calls/${call.id}`} aria-label="Open this call">
          {callStamp(call, trade)}
        </Link>
      </div>
      {words ? <p className="leading-relaxed text-pretty">{words}</p> : null}
      <Line
        items={
          trade
            ? [
                "Size " + usd(trade.sizeUsd),
                "Entry " + price(trade.entryPrice),
                trade.status === "closed" ? "Exit " + price(trade.exitPrice) : "Now " + price(trade.lastPrice),
                pct(tradeReturnPct(trade)),
                trade.status === "closed" ? "Profit " + usd(trade.pnlUsd, true) : null,
              ]
            : marketFacts(call.market)
        }
      />
    </Paper>
  )
}

export function TradeReceipt({ trade }: { trade: Trade }) {
  const closing = trade.status === "closing"
  const open = trade.status === "open" || closing
  const pnl = trade.pnlUsd ?? 0
  return (
    <Paper>
      <div className="flex items-start justify-between gap-3">
        <Who handle={trade.handle} token={trade.token} direction={trade.direction} when={closing ? "Sold " + (ago(trade.soldAt) || "just now") : open ? "Opened " + ago(trade.openedAt) : "Closed " + ago(trade.closedAt)} />
        <Link to={`/calls/${trade.callId}`} aria-label="Open this call">
          {closing ? <Stamp tone="quiet">Closing</Stamp> : open ? <Stamp tone="live">Open</Stamp> : pnl > 0 ? <Stamp tone="good">{trade.payoutUsd == null ? "Win" : "Paid " + usd(trade.payoutUsd)}</Stamp> : <Stamp tone="bad">Lost {usd(Math.abs(pnl))}</Stamp>}
        </Link>
      </div>
      {trade.note ? <p className="leading-relaxed text-pretty">{trade.note}</p> : null}
      <Line
        items={[
          "Size " + usd(trade.sizeUsd),
          "Entry " + price(trade.entryPrice),
          open ? "Now " + price(trade.lastPrice) : "Exit " + price(trade.exitPrice),
          pct(tradeReturnPct(trade)),
          closing ? "Sold, result in a moment" : open ? "Stop " + price(trade.stop) : "Profit " + usd(trade.pnlUsd, true),
          open && !closing ? "Target " + price(trade.target) : null,
        ]}
      />
    </Paper>
  )
}

/** The bot's running totals, printed like the foot of a receipt. */
export function StatBoard({ stats, loading }: { stats: Stats | null | undefined; loading: boolean }) {
  const cells: [string, string][] = [
    ["Fund", usd(stats?.fundUsd)],
    ["Realised profit", usd(stats?.realisedUsd, true)],
    ["Paid to callers", usd(stats?.paidUsd)],
    ["Calls judged", stats?.calls == null ? "-" : String(stats.calls)],
  ]
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-5 border-y border-dashed border-input py-5 sm:grid-cols-4">
      {cells.map(([label, value]) => (
        <div key={label}>
          <div className="font-mono text-[0.6875rem] tracking-wider text-muted-foreground uppercase">{label}</div>
          {loading ? <Skeleton className="mt-1 h-8 w-20" /> : <div className="mt-0.5 font-mono text-2xl font-medium tabular-nums">{value}</div>}
        </div>
      ))}
    </div>
  )
}

/** How many calls a day the bot gets: the average, today's count, and a bar for each of the last seven days. */
export function CallsADay({ days, loading }: { days: Day[] | null | undefined; loading: boolean }) {
  const { week, today, average, spanDays } = callsADay(days)
  const top = Math.max(1, ...week.map((d) => d.calls))
  const shown = average == null ? "0" : average >= 10 || Number.isInteger(average) ? String(Math.round(average)) : average.toFixed(1)
  const note =
    average == null
      ? "No calls yet. A tag counts once it names a token and a direction."
      : `${today} today · ${spanDays === 1 ? "first day of calls" : `average of the last ${spanDays} days`} · days in UTC`
  return (
    <div className="flex items-end justify-between gap-4 border-b border-dashed border-input py-5">
      <div className="min-w-0">
        <div className="font-mono text-[0.6875rem] tracking-wider text-muted-foreground uppercase">Calls a day</div>
        {loading ? <Skeleton className="mt-1 h-8 w-20" /> : <div className="mt-0.5 font-mono text-2xl font-medium tabular-nums">{shown}</div>}
        {loading ? null : <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{note}</p>}
      </div>
      <ol className="flex shrink-0 items-end gap-1.5" aria-label="Calls on each of the last seven days">
        {week.map((d, i) => (
          <li key={d.day} className="flex w-5 flex-col items-center gap-1" title={`${d.day}: ${d.calls} ${d.calls === 1 ? "call" : "calls"}`}>
            <span className="sr-only">
              {d.day}: {d.calls}
            </span>
            <span aria-hidden className="h-2.5 font-mono text-[0.625rem] leading-none text-muted-foreground tabular-nums">{d.calls || ""}</span>
            <span aria-hidden className="flex h-10 w-full items-end">
              <span
                className={cn("w-full rounded-[2px]", d.calls ? (i === 6 ? "bg-foreground" : "bg-foreground/45") : "bg-input")}
                style={{ height: d.calls ? `${Math.max(12, (d.calls / top) * 100)}%` : "2px" }}
              />
            </span>
            <span aria-hidden className="font-mono text-[0.625rem] leading-none text-muted-foreground">{d.label}</span>
          </li>
        ))}
      </ol>
    </div>
  )
}

export function ReceiptSkeletons({ rows = 3 }: { rows?: number }) {
  return (
    <div className="grid gap-3">
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className="h-28 w-full rounded-md" />
      ))}
    </div>
  )
}

export function Blank({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-md border border-dashed border-input px-5 py-8 text-center">
      <p className="font-medium">{title}</p>
      {children ? <div className="mx-auto mt-1 max-w-prose text-sm text-muted-foreground">{children}</div> : null}
    </div>
  )
}

export function LoadError() {
  return (
    <div className="rounded-md border border-dashed border-input px-5 py-6 text-center text-sm text-muted-foreground">
      This did not load. Check your connection and reload the page.
    </div>
  )
}

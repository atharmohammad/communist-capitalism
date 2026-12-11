import { useEffect, useState, type ReactNode } from "react"
import { Link } from "react-router"

import { Stamp } from "@/components/receipts"
import { useLive } from "@/hooks/use-live"
import { ago, pct, price, tradePoints, tradeReturnPct, usd, type Handle, type Trade } from "@/lib/data"
import { gainPct, points } from "@/lib/shares"
import { cn } from "@/lib/utils"

/** The caller as a person: their X picture once they have opened the site with X connected, their initial until then. */
export function CallerFace({ handle, small }: { handle: string; small?: boolean }) {
  const record = useLive<Handle>(`handles/${handle}`)
  const [broken, setBroken] = useState(false)
  const url = record.data?.imageUrl?.startsWith("https://pbs.twimg.com/") ? record.data.imageUrl.replace("_normal.", "_200x200.") : null
  return (
    <span className={cn("relative flex shrink-0", small ? "size-7 text-xs" : "size-11 text-base", "items-center justify-center overflow-hidden rounded-full border bg-muted font-mono font-medium uppercase")}>
      {url && !broken ? <img src={url} alt="" className="size-full object-cover" loading="lazy" referrerPolicy="no-referrer" onError={() => setBroken(true)} /> : handle.slice(0, 1)}
    </span>
  )
}

function useNow(everyMs: number) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), everyMs)
    return () => clearInterval(timer)
  }, [everyMs])
  return now
}

export function TimeLeft({ deadline }: { deadline: number }) {
  const left = Math.max(0, deadline - Math.floor(useNow(1000) / 1000))
  if (!left) return <>Time is up</>
  const two = (n: number) => String(n).padStart(2, "0")
  return (
    <>
      {Math.floor(left / 3600)}h {two(Math.floor((left % 3600) / 60))}m {two(left % 60)}s
    </>
  )
}

/** "Price read 20s ago": the watcher saves a price every minute, this says how fresh the last one is. */
export function Fresh({ at }: { at?: number | null }) {
  const s = Math.max(0, Math.floor(useNow(1000) / 1000) - (at ?? 0))
  if (!at) return null
  return <>price read {s < 90 ? `${s}s` : `${Math.floor(s / 60)}m`} ago</>
}

/**
 * The trade as a picture: the price since entry as a line, with the entry, stop and target drawn across it.
 * The part of the move that is profit is tinted green, the part that is loss red, and the dot is the price now.
 */
export function PriceChart({ trade, className }: { trade: Trade; className?: string }) {
  const open = trade.status !== "closed"
  const long = trade.direction !== "short"
  const points = tradePoints(trade)
  const last = points[points.length - 1]
  const prices = points.map((p) => p.p)
  const low = Math.min(trade.stop, trade.target, ...prices)
  const high = Math.max(trade.stop, trade.target, ...prices)
  const pad = (high - low) * 0.14 || high * 0.01
  const min = low - pad
  const max = high + pad
  const span = Math.max(1, last.s)
  const x = (s: number) => (s / span) * 100
  const y = (p: number) => ((max - p) / (max - min)) * 100
  const line = points.map((p, i) => `${i ? "L" : "M"}${x(p.s).toFixed(2)} ${y(p.p).toFixed(2)}`).join(" ")
  const entryY = y(trade.entryPrice)
  const area = `${line} L100 ${entryY.toFixed(2)} L0 ${entryY.toFixed(2)} Z`
  const winning = (tradeReturnPct(trade, last.p) ?? 0) >= 0
  const id = trade.id.replace(/[^a-zA-Z0-9]/g, "")
  const levels: { at: number; label: string; tone: string }[] = [
    { at: trade.target, label: "Target", tone: "text-success" },
    { at: trade.entryPrice, label: "Entry", tone: "text-foreground" },
    { at: trade.stop, label: "Stop", tone: "text-destructive" },
  ]
  return (
    <div className={cn("relative h-44 pr-[5.5rem] sm:h-52", className)} role="img" aria-label={`Price of ${trade.token} since entry, with the entry, stop and target marked`}>
      <div className="relative h-full">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible" aria-hidden>
          <defs>
            <clipPath id={`up-${id}`}>
              <rect x="0" y="0" width="100" height={entryY} />
            </clipPath>
            <clipPath id={`down-${id}`}>
              <rect x="0" y={entryY} width="100" height={Math.max(0, 100 - entryY)} />
            </clipPath>
          </defs>
          <path d={area} clipPath={`url(#up-${id})`} className={long ? "fill-success/15" : "fill-destructive/15"} />
          <path d={area} clipPath={`url(#down-${id})`} className={long ? "fill-destructive/15" : "fill-success/15"} />
          {levels.map((level) => (
            <line
              key={level.label}
              x1="0"
              x2="100"
              y1={y(level.at)}
              y2={y(level.at)}
              vectorEffect="non-scaling-stroke"
              strokeDasharray={level.label === "Entry" ? "2 3" : "5 4"}
              className={cn("stroke-current", level.tone, level.label === "Entry" && "opacity-50")}
              strokeWidth="1"
            />
          ))}
          <path d={line} fill="none" vectorEffect="non-scaling-stroke" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" className="stroke-foreground" />
        </svg>
        {levels.map((level) => (
          <span
            key={level.label}
            className={cn("absolute left-0 -translate-y-1/2 bg-card pr-1.5 font-mono text-[0.625rem] leading-none tracking-wider uppercase", level.tone)}
            style={{ top: `${y(level.at)}%` }}
          >
            {level.label}{level.label === "Entry" ? "" : " " + price(level.at)}
          </span>
        ))}
        <span
          className="absolute size-0 transition-[top] duration-700 ease-out motion-reduce:transition-none"
          style={{ left: "100%", top: `${y(last.p)}%` }}
        >
          {open ? <span className={cn("absolute -top-2.5 -left-2.5 size-5 rounded-full opacity-60 motion-safe:animate-ping", winning ? "bg-success" : "bg-destructive")} /> : null}
          <span className={cn("absolute -top-1.5 -left-1.5 size-3 rounded-full border-2 border-card", winning ? "bg-success" : "bg-destructive")} />
          <span
            key={last.p}
            className={cn(
              "absolute left-2.5 -translate-y-1/2 rounded-sm px-1 py-1 font-mono text-[0.6875rem] leading-none font-medium whitespace-nowrap text-card tabular-nums motion-safe:animate-[tick_0.7s_ease-out]",
              winning ? "bg-success" : "bg-destructive"
            )}
          >
            {price(last.p)}
          </span>
        </span>
      </div>
    </div>
  )
}

function Cell({ label, children, tone }: { label: string; children: ReactNode; tone?: string }) {
  return (
    <div>
      <div className="font-mono text-[0.625rem] tracking-wider text-muted-foreground uppercase">{label}</div>
      <div className={cn("mt-0.5 font-mono text-sm font-medium tabular-nums", tone)}>{children}</div>
    </div>
  )
}

/** One trade as a card a visitor reads at a glance: whose call, which way, the picture, the money. */
export function LiveTrade({ trade }: { trade: Trade }) {
  const open = trade.status === "open"
  const move = tradeReturnPct(trade)
  const pnl = open ? (move == null ? null : (trade.sizeUsd * move) / 100) : (trade.pnlUsd ?? 0)
  const up = (pnl ?? 0) >= 0
  const tone = pnl == null ? "text-muted-foreground" : up ? "text-success" : "text-destructive"
  const added = Math.max(0, gainPct(trade) ?? 0)
  return (
    <article className="grid gap-4 rounded-md border bg-card px-4 py-4 sm:px-5">
      <div className="flex items-center gap-3">
        <CallerFace handle={trade.handle} />
        <div className="min-w-0 flex-1">
          <div className="truncate leading-tight">
            <a href={`https://x.com/${trade.handle}/status/${trade.callId}`} target="_blank" rel="noreferrer" className="font-medium underline-offset-4 hover:underline">
              @{trade.handle}
            </a>{" "}
            <span className="text-muted-foreground">called it</span>
          </div>
          <div className="mt-0.5 font-mono text-sm">
            <span className="font-medium">{trade.token}</span> <span className="uppercase">{trade.direction}</span> <span className="text-muted-foreground">· {usd(trade.sizeUsd)}</span>
          </div>
        </div>
        <Link to={`/calls/${trade.callId}`} aria-label="Open this call" className="shrink-0">
          {open ? (
            <Stamp tone="live">
              <span className="relative flex size-1.5">
                <span className="absolute inline-flex size-full rounded-full bg-success opacity-75 motion-safe:animate-ping" />
                <span className="relative inline-flex size-1.5 rounded-full bg-success" />
              </span>
              Live
            </Stamp>
          ) : (trade.pnlUsd ?? 0) > 0 ? (
            <Stamp tone="good">Won</Stamp>
          ) : (
            <Stamp tone="bad">Lost {usd(Math.abs(trade.pnlUsd ?? 0))}</Stamp>
          )}
        </Link>
      </div>

      <div className="flex items-end justify-between gap-3">
        <div>
          <div className="font-mono text-[0.625rem] tracking-wider text-muted-foreground uppercase">{open ? (up ? "Profit so far" : "Loss so far") : up ? "Profit" : "Loss"}</div>
          <div key={String(pnl)} className={cn("font-mono text-4xl leading-none font-medium tabular-nums motion-safe:animate-[tick_0.7s_ease-out] sm:text-5xl", tone)}>
            {usd(pnl, true)}
          </div>
        </div>
        <div className={cn("pb-0.5 text-right font-mono text-lg leading-none font-medium tabular-nums", tone)}>
          {pct(move)}
          <div className="mt-1 text-[0.625rem] font-normal tracking-wider text-muted-foreground uppercase">
            {open ? <Fresh at={trade.lastCheckedAt} /> : <>closed {ago(trade.closedAt)}</>}
          </div>
        </div>
      </div>

      <PriceChart trade={trade} />

      <div className="perforated grid grid-cols-3 gap-x-3 gap-y-3 pt-3">
        <Cell label="Entry">{price(trade.entryPrice)}</Cell>
        {open ? <Cell label="Now" tone={tone}>{price(trade.lastPrice)}</Cell> : <Cell label="Exit">{price(trade.exitPrice)}</Cell>}
        {open ? (
          <Cell label="Time left">
            <TimeLeft deadline={trade.deadline} />
          </Cell>
        ) : (
          <Cell label="Added to caller's score" tone={added > 0 ? "text-success" : undefined}>
            {added > 0 ? points(added) : "0"}
          </Cell>
        )}
      </div>
    </article>
  )
}

/** The trades open right now, or the last closed one when none is, so the section is never empty once there is history. */
export function pickLiveTrades(trades: Trade[] | null | undefined): { open: Trade[]; closing: Trade[]; last: Trade | null } {
  const all = trades ?? []
  const open = all.filter((t) => t.status === "open")
  // Sold, result not written yet: no longer open, not yet a result.
  const closing = all.filter((t) => t.status === "closing")
  const closed = all.filter((t) => t.status === "closed").sort((a, b) => (b.closedAt ?? 0) - (a.closedAt ?? 0))
  return { open, closing, last: open.length || closing.length ? null : (closed[0] ?? null) }
}

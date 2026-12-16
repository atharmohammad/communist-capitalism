import { useEffect, useState } from "react"
import { Link } from "react-router"

import { useLive } from "@/hooks/use-live"
import { callWords, leverageLabel, pct, price, priceNow,tradePoints, tradeReturnPct, usd, type Call, type Trade } from "@/lib/data"
import { openPnl } from "@/lib/pot"
import { gainPct } from "@/lib/shares"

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
  if (!left) return <>time is up</>
  const two = (n: number) => String(n).padStart(2, "0")
  return (
    <>
      {Math.floor(left / 3600)}h {two(Math.floor((left % 3600) / 60))}m {two(left % 60)}s left
    </>
  )
}

/** The word on a trade: Open, Closing, Win or Loss. Red is for a trade that is live. */
export function TradeTag({ trade, to }: { trade: Trade; to?: string }) {
  const [cls, word] =
    trade.status === "open" ? ["tag open", "Open"] : trade.status === "closing" ? ["tag quiet", "Closing"] : (trade.pnlUsd ?? 0) > 0 ? ["tag win", "Win"] : ["tag", "Loss"]
  return to ? <Link to={to} className={cls} aria-label={`${word}. Open this call`}>{word}</Link> : <span className={cls}>{word}</span>
}

/** The trade's real price since entry, from the prices saved every minute, with the entry, target and stop across it. */
export function Spark({ trade }: { trade: Trade }) {
  const points = tradePoints(trade)
  const last = points[points.length - 1]
  const prices = points.map((p) => p.p)
  const low = Math.min(trade.stop, trade.target, ...prices)
  const high = Math.max(trade.stop, trade.target, ...prices)
  const pad = (high - low) * 0.1 || high * 0.01
  const span = Math.max(1, last.s)
  const y = (p: number) => ((high + pad - p) / (high - low + 2 * pad)) * 100
  const d = points.map((p, i) => `${i ? "L" : "M"}${((p.s / span) * 100).toFixed(2)},${y(p.p).toFixed(2)}`).join(" ")
  const levels: [string, number][] = [["Target", trade.target], ["Entry", trade.entryPrice], ["Stop", trade.stop]]
  return (
    <div className="spk" role="img" aria-label={`Price of ${trade.token} since entry, with the entry, target and stop marked`}>
      {levels.map(([name, at]) => (
        <div key={name} className="lv" style={{ top: `${y(at)}%` }}><span>{name}</span></div>
      ))}
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d={d} /></svg>
      <i className={"end" + (trade.status === "open" ? " live" : "")} style={{ top: `${y(last.p)}%` }} />
    </div>
  )
}

/** One trade as the reference's card: which way, whose call, the money, the price line, then the call or the prices. */
export function TradeCard({ trade }: { trade: Trade }) {
  const call = useLive<Call>(`calls/${trade.callId}`)
  const open = trade.status === "open"
  const closing = trade.status === "closing"
  const lev = leverageLabel(trade)
  const words = callWords(call.data) || call.data?.thesisText?.replace(/\s+/g, " ").slice(0, 160) || ""
  const result = gainPct(trade) ?? tradeReturnPct(trade)
  return (
    <article className="trade">
      <div className="top">
        <b>{trade.direction} {String(trade.token).replace(/^\$/, "")}{lev ? ` ${lev}` : ""}</b>
        <TradeTag trade={trade} to={`/calls/${trade.callId}`} />
      </div>
      <div className="who">
        <div>
          <div className="lab">{call.data?.found ? "Found by the bot, from" : "Called by"}</div>
          <div className="by"><Link to={`/callers/${trade.handle}`}>@{trade.handle}</Link></div>
        </div>
        <div>
          <div className="lab" style={{ textAlign: "right" }}>{open ? "P&L" : closing ? "Last seen" : "Result"}</div>
          <div className="pnl">{open || closing ? usd(openPnl(trade), true) : pct(result)}</div>
        </div>
      </div>
      <Spark trade={trade} />
      {open || closing ? (
        <div className="thesis">
          <div className="lab">The call</div>
          <p>{words ? `"${words}"` : `${trade.direction} ${trade.token}`}</p>
        </div>
      ) : null}
      <div className="px">
        <div><div className="lab">Entry</div><b>{price(trade.entryPrice)}</b></div>
        <div><div className="lab">Stop</div><b>{price(trade.stop)}</b></div>
        <div><div className="lab">Target</div><b>{price(trade.target)}</b></div>
        {open ? (
          <div><div className="lab">Now</div><b>{price(priceNow(trade))}</b></div>
        ) : closing ? (
          <div><div className="lab">Sold</div><b>Result soon</b></div>
        ) : (
          <div><div className="lab">Closed at</div><b>{price(trade.exitPrice)}</b></div>
        )}
      </div>
      <div className="tfoot">
        <span>{usd(trade.sizeUsd)} put in{lev ? ` at ${lev}` : ""}</span>
        <span>{open ? <TimeLeft deadline={trade.deadline} /> : closing ? "sold, result in a moment" : `${usd(trade.pnlUsd, true)} back in the pot`}</span>
        <Link to={`/calls/${trade.callId}`}>Full reasons</Link>
      </div>
    </article>
  )
}

/**
 * The trades for the home page's row: open ones first (a sale still landing counts as open), then closed ones, each
 * group newest first.
 */
export function pickTrades(trades: Trade[] | null | undefined, room = 12): { open: Trade[]; closing: Trade[]; shown: Trade[] } {
  const all = trades ?? []
  const newest = (a: Trade, b: Trade) => (b.openedAt ?? 0) - (a.openedAt ?? 0)
  const open = all.filter((t) => t.status === "open")
  const closing = all.filter((t) => t.status === "closing")
  const closed = all.filter((t) => t.status === "closed").sort((a, b) => (b.closedAt ?? b.openedAt ?? 0) - (a.closedAt ?? a.openedAt ?? 0))
  return { open, closing, shown: [...[...open, ...closing].sort(newest), ...closed].slice(0, Math.max(room, open.length + closing.length)) }
}

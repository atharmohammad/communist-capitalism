import type { ReactNode } from "react"
import { Link } from "react-router"

import { CallTag } from "@/components/calls-list"
import { TradeTag } from "@/components/trade-cards"
import { ago, callsADay, marketFacts, pct, price, tradeReturnPct, usd, type Call, type Day, type Stats, type Trade } from "@/lib/data"
import { gainPct } from "@/lib/shares"

function Nums({ items }: { items: (string | null)[] }) {
  const shown = items.filter(Boolean)
  if (!shown.length) return null
  return (
    <div className="nums">
      {shown.map((item, i) => (
        <span key={i}>{item}</span>
      ))}
    </div>
  )
}

function Slip({ head, tag, children }: { head: ReactNode; tag: ReactNode; children: ReactNode }) {
  return (
    <article className="slip">
      <div className="top">
        <b>{head}</b>
        {tag}
      </div>
      <div className="body">{children}</div>
    </article>
  )
}

const clean = (token: string | null | undefined) => String(token ?? "").replace(/^\$/, "")

/** One call as a paper slip: who called what, what the bot decided, and the numbers it decided on. */
export function CallReceipt({ call, trade }: { call: Call; trade?: Trade | null }) {
  const words = call.verdict || call.reason
  return (
    <Slip head={call.token ? `${call.direction ?? ""} ${clean(call.token)}` : "No token"} tag={<CallTag call={call} trade={trade} to={`/calls/${call.id}`} />}>
      <div className="lab">Called by</div>
      <div className="by">
        <Link to={`/callers/${call.handle}`}>@{call.handle}</Link> · {ago(call.createdAt)}
      </div>
      {words ? <p className="words">{words}</p> : null}
      <Nums
        items={
          trade
            ? [
                "Size " + usd(trade.sizeUsd),
                "Entry " + price(trade.entryPrice),
                trade.status === "closed" ? "Exit " + price(trade.exitPrice) : "Now " + price(trade.lastPrice),
                pct(trade.status === "closed" ? (gainPct(trade) ?? tradeReturnPct(trade)) : tradeReturnPct(trade)),
                trade.status === "closed" ? "Profit " + usd(trade.pnlUsd, true) : null,
              ]
            : marketFacts(call.market)
        }
      />
    </Slip>
  )
}

export function TradeReceipt({ trade }: { trade: Trade }) {
  const closing = trade.status === "closing"
  const open = trade.status === "open" || closing
  return (
    <Slip head={`${trade.direction} ${clean(trade.token)}`} tag={<TradeTag trade={trade} to={`/calls/${trade.callId}`} />}>
      <div className="lab">Called by</div>
      <div className="by">
        <Link to={`/callers/${trade.handle}`}>@{trade.handle}</Link> · {closing ? "sold " + (ago(trade.soldAt) || "just now") : open ? "opened " + ago(trade.openedAt) : "closed " + ago(trade.closedAt)}
      </div>
      {trade.note ? <p className="words">{trade.note}</p> : null}
      <Nums
        items={[
          "Size " + usd(trade.sizeUsd),
          "Entry " + price(trade.entryPrice),
          open ? "Now " + price(trade.lastPrice) : "Exit " + price(trade.exitPrice),
          pct(open ? tradeReturnPct(trade) : (gainPct(trade) ?? tradeReturnPct(trade))),
          closing ? "Sold, result in a moment" : open ? "Stop " + price(trade.stop) : "Profit " + usd(trade.pnlUsd, true),
          open && !closing ? "Target " + price(trade.target) : null,
        ]}
      />
    </Slip>
  )
}

/** The bot's running totals, and under them how many calls a day it gets: the average, today, and the last seven days. */
export function StatBoard({ stats, loading, days }: { stats: Stats | null | undefined; loading: boolean; days?: Day[] | null }) {
  const cells: [string, string][] = [
    ["Fund", usd(stats?.fundUsd)],
    ["Realised profit", usd(stats?.realisedUsd, true)],
    ["Paid out at $100,000", "The whole pot"],
    ["Calls judged", stats?.calls == null ? "-" : String(stats.calls)],
  ]
  const { week, today, average, spanDays } = callsADay(days)
  const top = Math.max(1, ...week.map((d) => d.calls))
  const shown = average == null ? "0" : average >= 10 || Number.isInteger(average) ? String(Math.round(average)) : average.toFixed(1)
  const note =
    average == null
      ? "No calls yet. A tag counts once it names a token and a direction."
      : `${today} today. ${spanDays === 1 ? "First day of calls" : `Average of the last ${spanDays} days`}. Days in UTC.`
  return (
    <div className="frame">
      <div className="in">
        <div className="cells">
          {cells.map(([label, value]) => (
            <div key={label}>
              <div className="lab">{label}</div>
              <b>{loading ? "-" : value}</b>
            </div>
          ))}
        </div>
        {days === undefined ? null : (
          <div className="row" style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 16 }}>
            <div style={{ minWidth: 0 }}>
              <div className="lab">Calls a day</div>
              <div className="big" style={{ fontSize: 34 }}>{shown}</div>
              <p className="note">{note}</p>
            </div>
            <ol className="bars" aria-label="Calls on each of the last seven days">
              {week.map((d, i) => (
                <li key={d.day} className={i === 6 ? "today" : undefined} title={`${d.day}: ${d.calls} ${d.calls === 1 ? "call" : "calls"}`}>
                  <span className="sr-only">{d.day}: {d.calls}</span>
                  <span aria-hidden="true" style={{ height: 11 }}>{d.calls || ""}</span>
                  <span aria-hidden="true" className="col"><i style={{ height: d.calls ? `${Math.max(12, (d.calls / top) * 100)}%` : 2 }} /></span>
                  <span aria-hidden="true">{d.label}</span>
                </li>
              ))}
            </ol>
          </div>
        )}
      </div>
    </div>
  )
}

export function ReceiptSkeletons() {
  return <p className="empty">Reading the record…</p>
}

export function Blank({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="empty">
      <b>{title}</b>
      {children}
    </div>
  )
}

export function LoadError() {
  return <p className="empty">This did not load. Check your connection and reload the page.</p>
}

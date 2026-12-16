import { useEffect, useMemo, useRef, useState } from "react"
import { Link } from "react-router"

import { useCallCount } from "@/components/facts"
import { TradeTag } from "@/components/trade-cards"
import { useLive } from "@/hooks/use-live"
import { BOT_HANDLE, ago, callHead, callWords, type Call, type Stats, type Trade } from "@/lib/data"

export type Filter = "all" | "open" | "win" | "loss" | "passed"
const PAGE = 20

/**
 * The three states a call can be in before it has a result: liked and sizing (the quick look said yes, nothing is
 * bought yet), taken, or passed. Once it has a trade, the trade's own word says more (Open, Win, Loss).
 */
export function callState(call: Call | null | undefined): [cls: string, word: string] {
  return call?.status === "liked"
    ? ["tag sizing", "Liked, sizing"]
    : call?.status === "taken"
      ? ["tag open", "Taken"]
      : call?.status === "dropped"
        ? ["tag denied", "Passed"]
        : call?.status === "closed"
          ? ["tag", "Closed"]
          : ["tag quiet", "In review"]
}

/** The word on a call: its trade's word once it has one, else its own state. */
export function CallTag({ call, trade, to }: { call: Call | null; trade?: Trade | null; to?: string }) {
  if (trade) return <TradeTag trade={trade} to={to} />
  const [cls, word] = callState(call)
  return to ? <Link to={to} className={cls} aria-label={`${word}. Open this call`}>{word}</Link> : <span className={cls}>{word}</span>
}

/** One call: who said what, and what the bot posted back on X, at the verdict and at the close. */
export function CallRow({ callId, handle, trade, call: given }: { callId: string; handle: string; trade?: Trade | null; call: Call | null }) {
  const fetched = useLive<Call>(given ? null : `calls/${callId}`)
  const call = given ?? fetched.data ?? null
  const words = callWords(call) || (callHead(call) || [trade?.direction, trade?.token].filter(Boolean).join(" "))
  const reply = call?.replyText?.trim() || null
  const follow = call?.followReplyText?.trim() || null
  const closing = call?.closeReplyText?.trim() || null
  const xPost = closing && call?.closeReplyId ? call.closeReplyId : follow && call?.followReplyId ? call.followReplyId : (call?.replyId ?? null)
  const xUrl = xPost ? `https://x.com/${BOT_HANDLE}/status/${xPost}` : `https://x.com/${handle}/status/${callId}`
  const when = ago(call?.createdAt ?? trade?.openedAt)
  return (
    <article className="call">
      <div className="meta">
        <span className="by"><Link to={`/callers/${handle}`}>@{handle}</Link></span>
        <CallTag call={call} trade={trade} to={`/calls/${callId}`} />
      </div>
      {/* Long text is cut to a few lines by the stylesheet; the call's own page has all of it. */}
      <p className="said" title={words}>"{words}"</p>
      {call?.found ? <p className="bot short"><span>FOUND BY THE BOT</span>A public post. Nobody tagged the bot.</p> : null}
      {call?.thesisBy && call.thesisText ? (
        <p className="bot short"><span>THESIS</span>{`From ${call.thesisBy}: ${call.thesisText.replace(/\s+/g, " ").slice(0, 200)}`}</p>
      ) : null}
      {reply ? <p className={follow || closing ? "bot short" : "bot"}><span>BOT</span>{reply}</p> : null}
      {follow ? <p className="bot short"><span>AFTER A CLOSER LOOK</span>{follow}</p> : null}
      {closing ? <p className="bot short"><span>AT THE CLOSE</span>{closing}</p> : null}
      {call?.closeReply2Text?.trim() ? <p className="bot short"><span>AT THE SECOND CLOSE</span>{call.closeReply2Text.trim()}</p> : null}
      <div className="more">
        {when ? <span>{when}</span> : null}
        <Link to={`/calls/${callId}`}>Full reasons</Link>
        <a href={xUrl} target="_blank" rel="noreferrer">View on X</a>
      </div>
    </article>
  )
}

/**
 * Every call, newest first, as compact cards in one row that scrolls sideways, with filter chips. Three cards show at
 * desktop width and one on a phone, each with the next peeking in. The count of all calls is the header's own, off the
 * calls themselves; the others are the fund manager's totals.
 */
export function CallsList({ byCall, stats }: { byCall: Map<string, Trade>; stats: Stats | null | undefined }) {
  const [filter, setFilter] = useState<Filter>("all")
  const [limit, setLimit] = useState(PAGE)
  const tradeMode = filter === "win" || filter === "loss"
  const callFilter = filter === "open" ? { status: "taken" } : filter === "passed" ? { status: "dropped" } : undefined
  const calls = useLive<Call[]>(tradeMode ? null : "calls", { ...(callFilter ? { filter: callFilter } : {}), sort: { createdAt: -1 }, limit })
  const trades = useLive<Trade[]>(tradeMode ? "trades" : null, { filter: { status: "closed" }, sort: { closedAt: -1 }, limit })

  const rawCount = tradeMode ? (trades.data?.length ?? 0) : (calls.data?.length ?? 0)
  const more = rawCount >= limit
  const shownTrades = useMemo(() => (trades.data ?? []).filter((t) => (filter === "win" ? (t.pnlUsd ?? 0) > 0 : (t.pnlUsd ?? 0) <= 0)), [trades.data, filter])
  const shown = tradeMode ? shownTrades.length : rawCount
  const loading = tradeMode ? trades.loading : calls.loading
  const error = tradeMode ? trades.error : calls.error

  // Win and loss are split from closed trades here, so fetch further when a page holds too few.
  useEffect(() => {
    if (tradeMode && more && !loading && shown < 6) setLimit((n) => n + PAGE * 2)
  }, [tradeMode, more, loading, shown])

  const s = stats
  const total = useCallCount(s)
  const n = (v: number | null | undefined) => (s ? Math.max(0, v ?? 0) : null)
  const chips: [Filter, string, number | null][] = [
    ["all", "All", total],
    ["open", "Open", n((s?.taken ?? 0) - (s?.wins ?? 0) - (s?.losses ?? 0))],
    ["win", "Win", n(s?.wins)],
    ["loss", "Loss", n(s?.losses)],
    ["passed", "Passed", n(s?.dropped)],
  ]
  const row = useRef<HTMLDivElement>(null)
  const pick = (f: Filter) => {
    setFilter(f)
    setLimit(PAGE)
    row.current?.scrollTo({ left: 0 })
  }
  return (
    <>
      <div className="chips" role="group" aria-label="Filter calls by status">
        {chips.map(([key, name, count]) => (
          <button key={key} className="chip" type="button" aria-pressed={filter === key} onClick={() => pick(key)}>
            {name} {count == null ? null : <i>{count}</i>}
          </button>
        ))}
      </div>
      <div className="calls" ref={row} role="region" aria-label="All calls, newest first. Scroll sideways for older calls." tabIndex={0}>
        {loading && !shown ? (
          <p className="none">Reading the record…</p>
        ) : error ? (
          <p className="none">This did not load. Check your connection and reload the page.</p>
        ) : !shown ? (
          <p className="none">{filter === "all" ? "No calls yet. The first one is yours to make." : filter === "win" ? "No calls here yet. The first win is still open." : "No calls here yet."}</p>
        ) : tradeMode ? (
          shownTrades.map((t) => <CallRow key={t.id} callId={t.callId} handle={t.handle} trade={t} call={null} />)
        ) : (
          (calls.data ?? []).map((c) => <CallRow key={c.id} callId={c.id} handle={c.handle} trade={byCall.get(c.id)} call={c} />)
        )}
        {more && shown ? (
          <button className="chip older" type="button" onClick={() => setLimit((v) => v + PAGE)}>Show older calls</button>
        ) : null}
      </div>
    </>
  )
}

import { Link, useParams } from "react-router"

import { Blank, callStamp, LoadError, ReceiptSkeletons } from "@/components/receipts"
import { SiteShell } from "@/components/site-shell"
import { useLive } from "@/hooks/use-live"
import { useSold } from "@/hooks/use-sold"
import { ago, leverageLabel, marketFacts, marketSource, pct, price, tradeReturnPct, usd, type Call, type Trade } from "@/lib/data"
import { gainPct, points } from "@/lib/shares"

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="perforated flex items-baseline justify-between gap-4 py-2">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="text-right font-mono text-sm tabular-nums">{value}</dd>
    </div>
  )
}

/** One call, printed as a full receipt: the call, the verdict, the trade and the payout. */
export function CallDetailPage() {
  const { callId = "" } = useParams()
  const call = useLive<Call>(callId ? `calls/${callId}` : null)
  const trades = useLive<Trade[]>(callId ? "trades" : null, { filter: { callId }, limit: 1 })
  const c = call.data
  const t = useSold(trades.data)?.[0] ?? null
  const added = t ? Math.max(0, gainPct(t) ?? 0) : 0
  const source = marketSource(c?.market)
  const readAt = source?.at ? new Date(source.at * 1000).toISOString().slice(0, 16).replace("T", " ") + " UTC" : null

  return (
    <SiteShell width="narrow">
      {call.loading ? (
        <ReceiptSkeletons rows={1} />
      ) : call.error ? (
        <LoadError />
      ) : !c ? (
        <Blank title="No call here">
          This call does not exist. <Link to="/bot" className="underline underline-offset-4">See the bot's record.</Link>
        </Blank>
      ) : (
        <article className="rounded-md border bg-card px-5 py-6 sm:px-7">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="font-mono text-[0.6875rem] tracking-wider text-muted-foreground uppercase">Call receipt · {ago(c.createdAt)}</div>
              <h1 className="mt-1 text-4xl leading-tight">
                {c.token ?? "No token"} {c.direction ?? ""}
              </h1>
              <Link to={`/callers/${c.handle}`} className="text-sm hover:underline">
                called by @{c.handle}
              </Link>
            </div>
            {callStamp(c, t)}
          </div>

          {c.text ? (
            <blockquote className="mt-5 border-l-2 pl-3 text-sm leading-relaxed [overflow-wrap:anywhere] whitespace-pre-wrap text-muted-foreground">{c.text}</blockquote>
          ) : null}
          {c.thesisBy && c.thesisText ? (
            <p className="mt-3 text-sm leading-relaxed [overflow-wrap:anywhere] whitespace-pre-wrap text-muted-foreground">
              <span className="font-bold text-foreground">The thesis it replied to, from {c.thesisBy}:</span> {c.thesisText}
            </p>
          ) : null}

          {c.replyText ? (
            <div className="mt-5">
              <div className="font-mono text-[0.6875rem] tracking-wider text-muted-foreground uppercase">What it replied on X</div>
              <p className="mt-1 leading-relaxed text-pretty">{c.replyText}</p>
              {c.closeReplyText ? <p className="mt-2 leading-relaxed text-pretty">{c.closeReplyText}</p> : null}
            </div>
          ) : null}

          {c.verdict || c.reason ? (
            <div className="mt-5">
              <div className="font-mono text-[0.6875rem] tracking-wider text-muted-foreground uppercase">The fund manager's full reasons</div>
              <p className="mt-1 leading-relaxed text-pretty [overflow-wrap:anywhere] whitespace-pre-line">{c.verdict || c.reason}</p>
            </div>
          ) : null}

          {source ? (
            <div className="mt-5">
              <div className="font-mono text-[0.6875rem] tracking-wider text-muted-foreground uppercase">The numbers it judged on</div>
              <p className="mt-1 text-sm leading-relaxed text-pretty">
                <span className="font-bold">Data source: {source.name}.</span> Price, candles, volume, buyers and liquidity are {source.name}'s on-chain data
                {source.pool ? <> for the {source.pool} pool</> : null}
                {readAt ? <>, read {readAt}</> : null}.{source.perp ? " The perp's price and order book are read from Phoenix." : ""}
              </p>
            </div>
          ) : null}
          <dl className={source ? "mt-2" : "mt-5"}>
            {marketFacts(c.market).map((fact) => {
              const i = fact.lastIndexOf(" ")
              return <Row key={fact} label={fact.slice(0, i)} value={fact.slice(i + 1)} />
            })}
            {t ? (
              <>
                <Row label="Money put in" value={usd(t.sizeUsd)} />
                <Row label="Where" value={t.venue === "phoenix" ? "Phoenix perp" : "Spot swap"} />
                <Row label="Leverage" value={t.venue === "phoenix" ? (leverageLabel(t) ?? "1x") : "None (1x)"} />
                {leverageLabel(t) ? <Row label="Position" value={usd(t.sizeUsd * (t.leverage ?? 1))} /> : null}
                <Row label="Entry" value={price(t.entryPrice)} />
                {t.status === "closing" ? (
                  <>
                    <Row label="Last price seen" value={price(t.lastPrice)} />
                    <Row label="Sold" value="Result in a moment" />
                  </>
                ) : t.status === "open" ? (
                  <>
                    <Row label="Last price" value={price(t.lastPrice)} />
                    <Row label="Stop" value={price(t.stop)} />
                    <Row label="Target" value={price(t.target)} />
                    <Row label="Return so far" value={pct(tradeReturnPct(t))} />
                  </>
                ) : (
                  <>
                    <Row label="Exit" value={price(t.exitPrice)} />
                    <Row label="Return on the money put in" value={pct(gainPct(t) ?? tradeReturnPct(t))} />
                    <Row label="Profit, back in the fund" value={usd(t.pnlUsd, true)} />
                    <Row label="Added to the caller's score" value={added > 0 ? points(added) : "0 (a loss takes nothing away)"} />
                  </>
                )}
              </>
            ) : null}
          </dl>
          {c.mint ? <p className="mt-3 font-mono text-xs break-all text-muted-foreground">Mint: {c.mint}</p> : null}
        </article>
      )}
    </SiteShell>
  )
}

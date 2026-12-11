import { Link, useParams } from "react-router"

import { Blank, callStamp, LoadError, ReceiptSkeletons } from "@/components/receipts"
import { SiteShell } from "@/components/site-shell"
import { useLive } from "@/hooks/use-live"
import { useSold } from "@/hooks/use-sold"
import { ago, marketFacts, pct, price, tradeReturnPct, usd, type Call, type Trade } from "@/lib/data"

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
  const share = t?.shareBps != null ? t.shareBps / 100 + "%" : "50%"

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
            <blockquote className="mt-5 border-l-2 pl-3 text-sm leading-relaxed whitespace-pre-wrap text-muted-foreground">{c.text}</blockquote>
          ) : null}

          {c.verdict || c.reason ? (
            <div className="mt-5">
              <div className="font-mono text-[0.6875rem] tracking-wider text-muted-foreground uppercase">The bot's verdict</div>
              <p className="mt-1 leading-relaxed text-pretty">{c.verdict || c.reason}</p>
            </div>
          ) : null}

          <dl className="mt-5">
            {marketFacts(c.market).map((fact) => {
              const i = fact.lastIndexOf(" ")
              return <Row key={fact} label={fact.slice(0, i)} value={fact.slice(i + 1)} />
            })}
            {t ? (
              <>
                <Row label="Size" value={usd(t.sizeUsd)} />
                <Row label="Venue" value={t.venue === "phoenix" ? "Phoenix perp, 1x" : t.venue} />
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
                    <Row label="Return" value={pct(tradeReturnPct(t))} />
                    <Row label="Profit" value={usd(t.pnlUsd, true)} />
                    <Row label={`Caller's share (${share})`} value={(t.pnlUsd ?? 0) > 0 && t.payoutUsd == null ? "On its way" : usd(t.payoutUsd ?? 0)} />
                  </>
                )}
              </>
            ) : null}
          </dl>
          {t?.payoutRef ? <p className="mt-3 font-mono text-xs break-all text-muted-foreground">Payout: {t.payoutRef}</p> : null}
          {c.mint ? <p className="mt-3 font-mono text-xs break-all text-muted-foreground">Mint: {c.mint}</p> : null}
        </article>
      )}
    </SiteShell>
  )
}

import { Link, useParams } from "react-router"

import { CallTag } from "@/components/calls-list"
import { Blank, LoadError, ReceiptSkeletons } from "@/components/receipts"
import { SiteShell } from "@/components/site-shell"
import { useLive } from "@/hooks/use-live"
import { useSold } from "@/hooks/use-sold"
import { ago, callHead, callLegs, callTyped, leverageLabel, priceNow, marketFacts, marketSource, pct, price, tradeReturnPct, usd, type Call, type Trade } from "@/lib/data"
import { Button } from "@/components/ui/button"
import { gainPct, points, scoreOf } from "@/lib/shares"
import { savePicture, shareLink } from "@/lib/wins"

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  )
}

const LEG_STATE: Record<string, string> = { liked: "Liked, sizing", taken: "Taken", passed: "Passed", untradable: "Not tradable", new: "Being judged" }

/** One trade's numbers: what went in, where, and how it stands or ended. */
function TradeRows({ t }: { t: Trade }) {
  const added = scoreOf(t)
  return (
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
          <Row label="Last price" value={price(priceNow(t))} />
          <Row label="Stop" value={price(t.stop)} />
          <Row label="Target" value={price(t.target)} />
          <Row label="Return so far" value={pct(tradeReturnPct(t))} />
        </>
      ) : (
        <>
          <Row label="Exit" value={price(t.exitPrice)} />
          <Row label="Return on the money put in" value={pct(gainPct(t) ?? tradeReturnPct(t))} />
          <Row label="Profit, back in the fund" value={usd(t.pnlUsd, true)} />
          <Row label="Added to the caller's score" value={added > 0 ? `${points(added)} (the profit as a percent of the whole pot)` : "0 (a loss takes nothing away)"} />
        </>
      )}
    </>
  )
}

/** One call, printed as a full paper slip: the call, the reply, the full reasons, the numbers and the trade. */
export function CallDetailPage() {
  const { callId = "" } = useParams()
  const call = useLive<Call>(callId ? `calls/${callId}` : null)
  // A call opens one trade, or two when it named several legs and two stood on their own numbers.
  const trades = useLive<Trade[]>(callId ? "trades" : null, { filter: { callId }, limit: 2 })
  const c = call.data
  const all = (useSold(trades.data) ?? []).slice().sort((a, b) => (a.openedAt ?? 0) - (b.openedAt ?? 0))
  const t = all[0] ?? null
  const legs = callLegs(c)
  const source = marketSource(c?.market)
  // The three states, in words: liked and sizing, taken, or passed.
  const standing = !c
    ? null
    : c.status === "liked"
      ? "Liked, sizing. The fund manager likes this call and is sizing it up. Nothing is bought yet, and a closer look can still end in a pass."
      : c.status === "taken" || c.status === "closed"
        ? c.likedAt ? "Taken. Liked at the quick look, then bought after a closer look." : "Taken."
        : c.status === "dropped"
          ? c.likedAt ? "Passed. Liked at the quick look, then passed after a closer look. Nothing was bought." : "Passed. Nothing was bought."
          : null
  // A win can be shared: the newest closed trade of this call that made money.
  const win = all.filter((one) => one.status === "closed" && (one.pnlUsd ?? 0) > 0).pop() ?? null
  const readAt = source?.at ? new Date(source.at * 1000).toISOString().slice(0, 16).replace("T", " ") + " UTC" : null

  return (
    <SiteShell width="narrow">
      {call.loading ? (
        <ReceiptSkeletons />
      ) : call.error ? (
        <LoadError />
      ) : !c ? (
        <Blank title="No call here">
          This call does not exist. <Link to="/bot" className="underline underline-offset-4">See the bot's record.</Link>
        </Blank>
      ) : (
        <>
          <div className="kick">Call receipt. {ago(c.createdAt)}.</div>
          <h1>{callHead(c) || "No token"}</h1>
          <article className="slip" style={{ marginTop: 24 }}>
            <div className="top">
              <b>Called by <Link to={`/callers/${c.handle}`}>@{c.handle}</Link></b>
              <CallTag call={c} trade={t} />
            </div>
            <div className="body">
              {c.text ? (
                <>
                  <div className="lab">The call</div>
                  <p className="typed">{callTyped(c)}</p>
                </>
              ) : null}
              {c.thesisBy && c.thesisText ? (
                <div className="part">
                  <div className="lab">The thesis it replied to, from {c.thesisBy}</div>
                  <p className="typed">{c.thesisText}</p>
                </div>
              ) : null}

              {c.replyText ? (
                <div className="part">
                  <div className="lab">What it replied on X</div>
                  <p className="words" style={{ marginTop: 4 }}>{c.replyText}</p>
                  {c.followReplyText ? <p className="words">{c.followReplyText}</p> : null}
                  {c.closeReplyText ? <p className="words">{c.closeReplyText}</p> : null}
                  {c.closeReply2Text ? <p className="words">{c.closeReply2Text}</p> : null}
                </div>
              ) : null}

              {standing ? (
                <div className="part">
                  <div className="lab">Where it stands</div>
                  <p className="words" style={{ marginTop: 4 }}>{standing}</p>
                </div>
              ) : null}

              {win ? (
                <div className="part">
                  <div className="lab">This call won</div>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <Button asChild className="h-11">
                      <a href={shareLink(win)} target="_blank" rel="noreferrer">Share on X</a>
                    </Button>
                    {c.shareImage ? (
                      <Button type="button" variant="ghost" className="h-11" style={{ background: "transparent", color: "inherit", border: "2px solid currentColor" }} onClick={() => void savePicture(c.shareImage!, `communist-capitalism-${String(win.token).replace(/[^A-Za-z0-9]/g, "").toLowerCase() || "win"}.png`)}>
                        Save picture
                      </Button>
                    ) : null}
                  </div>
                </div>
              ) : null}

              {legs.length ? (
                <div className="part">
                  <div className="lab">The legs. Judged once, two trades at most.</div>
                  {legs.map((l) => (
                    <p key={l.token + (l.direction ?? "")} className="words" style={{ marginTop: 4, fontSize: 15 }}>
                      <b>{l.direction ? `${l.direction} ` : ""}{String(l.token).replace(/^\$/, "")}: {LEG_STATE[l.state] ?? l.state}.</b> {l.why}
                    </p>
                  ))}
                </div>
              ) : null}

              {c.verdict || c.reason ? (
                <div className="part">
                  <div className="lab">The fund manager's full reasons</div>
                  <p className="words" style={{ marginTop: 4, whiteSpace: "pre-line" }}>{c.verdict || c.reason}</p>
                </div>
              ) : null}

              <div className="part">
                {source ? (
                  <>
                    <div className="lab">The numbers it judged on</div>
                    <p className="words" style={{ marginTop: 4, fontSize: 15 }}>
                      <b>Data source: {source.name}.</b> Price, candles, volume, buyers and liquidity are {source.name}'s on-chain data
                      {source.pool ? <> for the {source.pool} pool{source.busiest ? ", the token's busiest by 24 hour volume" : ""}</> : null}
                      {readAt ? <>, read {readAt}</> : null}.{source.perp ? " The perp's price and order book are read from Phoenix." : ""}
                    </p>
                  </>
                ) : null}
                <dl>
                  {source?.pool ? <Row label="Pool used" value={source.pool} /> : null}
                  {source?.poolAddress ? <Row label="Pool address" value={source.poolAddress.slice(0, 4) + "..." + source.poolAddress.slice(-4)} /> : null}
                  {source?.poolVolume24hUsd != null ? <Row label="Pool volume, 24 hours" value={usd(source.poolVolume24hUsd).replace(/\.\d\d$/, "")} /> : null}
                  {marketFacts(c.market).map((fact) => {
                    const i = fact.lastIndexOf(" ")
                    return <Row key={fact} label={fact.slice(0, i)} value={fact.slice(i + 1)} />
                  })}
                  {all.length === 1 && t ? <TradeRows t={t} /> : null}
                </dl>
                {all.length > 1
                  ? all.map((one) => (
                      <div key={one.id} style={{ marginTop: 14 }}>
                        <div className="lab">The trade: {one.direction} {String(one.token).replace(/^\$/, "")}</div>
                        <dl><TradeRows t={one} /></dl>
                      </div>
                    ))
                  : null}
                {c.mint && !c.mint.startsWith("perp:") ? <p className="mint">Mint: {c.mint}</p> : null}
              </div>
            </div>
          </article>
        </>
      )}
    </SiteShell>
  )
}

import { useMemo } from "react"
import { Link } from "react-router"

import { pickLiveTrades } from "@/components/live-trade"
import { CallsFeed, Rail, Scoreboard, TradeTicket } from "@/components/home-board"
import { CallGuide } from "@/components/call-guide"
import { Blank, LoadError } from "@/components/receipts"
import { Section, SiteShell } from "@/components/site-shell"
import { useLive } from "@/hooks/use-live"
import { OFFICIAL, notOpenYet, type Bot, type Stats, type Trade } from "@/lib/data"

const steps: [string, string][] = [
  ["It checks the numbers", "Candles, volume, who is buying, and the hard rules. A strong argument does not replace them."],
  ["It replies in public", "Take or drop, with what it judged on. A call it takes becomes a trade from its own fund."],
  ["Profit pays the caller", "When a trade closes in profit, half goes to the caller's wallet. A loss pays nothing and costs the caller nothing."],
]

export function useTradesByCall() {
  const trades = useLive<Trade[]>("trades", { sort: { openedAt: -1 }, limit: 200 })
  const byCall = useMemo(() => new Map((trades.data ?? []).map((t) => [t.callId, t])), [trades.data])
  return { ...trades, byCall }
}

export function Home() {
  const bot = useLive<Bot>(`bots/${OFFICIAL}`)
  const soon = notOpenYet(bot.data)
  const handle = bot.data?.xHandle
  const stats = useLive<Stats>(`stats/${OFFICIAL}`)
  const { byCall, data: trades } = useTradesByCall()
  const live = useMemo(() => pickLiveTrades(trades), [trades])

  return (
    <SiteShell>
      <section className="sm:pt-6">
        {soon ? (
          <p className="mb-3 inline-block rounded-sm border border-dashed border-input px-2 py-1 font-mono text-xs tracking-widest uppercase">Coming soon</p>
        ) : null}
        <h1 className="text-5xl leading-[1.02] sm:text-7xl">
          Shill me <em>a trade.</em>
        </h1>
        <p className="mt-3 max-w-prose text-lg leading-snug text-muted-foreground">
          Tag {handle ? <span className="font-medium text-foreground">@{handle}</span> : "the fund manager"} on X with a call. If the trade profits, half is yours.
        </p>
      </section>

      <Section title="Scoreboard" aside={<Link to="/bot" className="underline-offset-4 hover:underline">Rules and full record</Link>}>
        {stats.error ? <LoadError /> : <Scoreboard stats={stats.data} open={live.open} loading={stats.loading} />}
      </Section>

      <Section title={live.open.length ? "Open trades" : "Last trade"} aside={live.open.length ? `${live.open.length} open` : live.last ? "Nothing open right now" : undefined}>
        {live.open.length ? (
          <Rail count={live.open.length}>
            {live.open.map((trade) => (
              <TradeTicket key={trade.id} trade={trade} single={live.open.length === 1} />
            ))}
          </Rail>
        ) : live.last ? (
          <TradeTicket trade={live.last} single />
        ) : (
          <Blank title="No trades yet">The first call the fund manager takes shows here as a receipt, live.</Blank>
        )}
      </Section>

      <Section title="All calls">
        <CallsFeed byCall={byCall} />
      </Section>

      <div className="mt-10">
        <CallGuide />
      </div>

      <Section title="What happens to a call">
        <ol className="grid gap-5 sm:grid-cols-3">
          {steps.map(([title, text], i) => (
            <li key={title} className="perforated pt-3">
              <div className="font-mono text-xs text-muted-foreground">0{i + 1}</div>
              <h3 className="mt-1 text-xl">{title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{text}</p>
            </li>
          ))}
        </ol>
      </Section>
    </SiteShell>
  )
}

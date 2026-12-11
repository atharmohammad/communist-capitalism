import { useMemo } from "react"
import { Link } from "react-router"

import { LiveTrade, pickLiveTrades } from "@/components/live-trade"
import { CallGuide } from "@/components/call-guide"
import { Blank, CallReceipt, CallsADay, LoadError, ReceiptSkeletons, StatBoard } from "@/components/receipts"
import { Section, SiteShell } from "@/components/site-shell"
import { useLive } from "@/hooks/use-live"
import { OFFICIAL, notOpenYet, type Bot, type Call, type Day, type Stats, type Trade } from "@/lib/data"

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
  const calls = useLive<Call[]>("calls", { sort: { createdAt: -1 }, limit: 6 })
  const days = useLive<Day[]>("days", { filter: { botId: OFFICIAL }, sort: { day: -1 }, limit: 7 })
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

      {live.open.length ? (
        <Section title={live.open.length > 1 ? "In trades right now" : "In a trade right now"}>
          <div className={live.open.length > 1 ? "grid gap-3 lg:grid-cols-2" : "grid gap-3"}>
            {live.open.map((trade) => (
              <LiveTrade key={trade.id} trade={trade} />
            ))}
          </div>
        </Section>
      ) : live.last ? (
        <Section title="Last trade" aside="Nothing open right now">
          <LiveTrade trade={live.last} />
        </Section>
      ) : null}

      <div className="mt-8">
        <CallGuide />
      </div>

      <Section title="The fund manager" aside={<Link to="/bot" className="underline-offset-4 hover:underline">Rules and full record</Link>}>
        {stats.error ? <LoadError /> : <StatBoard stats={stats.data} loading={stats.loading} />}
        {days.error ? null : <CallsADay days={days.data} loading={days.loading} />}
      </Section>

      <Section title="Latest calls">
        {calls.loading ? (
          <ReceiptSkeletons />
        ) : calls.error ? (
          <LoadError />
        ) : calls.data?.length ? (
          <div className="grid gap-3">
            {calls.data.map((call) => (
              <CallReceipt key={call.id} call={call} trade={byCall.get(call.id)} />
            ))}
          </div>
        ) : (
          <Blank title="No calls yet">
            The first call the fund manager judges shows here, with the numbers it judged on.
          </Blank>
        )}
      </Section>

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

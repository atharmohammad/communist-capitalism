import { useMemo } from "react"
import { Link } from "react-router"

import { Blank, CallReceipt, LoadError, ReceiptSkeletons, StatBoard } from "@/components/receipts"
import { Section, SiteShell } from "@/components/site-shell"
import { Button } from "@/components/ui/button"
import { useLive } from "@/hooks/use-live"
import { OFFICIAL, type Call, type Stats, type Trade } from "@/lib/data"

const steps: [string, string][] = [
  ["Call it in public", "Tag the bot on X with a token, a direction and why now. Evidence goes in a reply."],
  ["The bot checks the numbers", "Candles, volume, who is buying, and the hard rules. It replies with what it judged on, take or drop."],
  ["Profit pays the caller", "When a trade closes in profit, half goes to the caller's wallet. A loss pays nothing and costs the caller nothing."],
]

export function useTradesByCall() {
  const trades = useLive<Trade[]>("trades", { sort: { openedAt: -1 }, limit: 200 })
  const byCall = useMemo(() => new Map((trades.data ?? []).map((t) => [t.callId, t])), [trades.data])
  return { ...trades, byCall }
}

export function Home() {
  const stats = useLive<Stats>(`stats/${OFFICIAL}`)
  const calls = useLive<Call[]>("calls", { sort: { createdAt: -1 }, limit: 6 })
  const { byCall } = useTradesByCall()

  return (
    <SiteShell>
      <section className="pt-4 sm:pt-10">
        <h1 className="max-w-[18ch] text-5xl leading-[1.02] sm:text-7xl">
          A good call on X makes money for everyone <em>but the caller.</em>
        </h1>
        <p className="mt-5 max-w-prose text-lg leading-relaxed text-muted-foreground">
          AgentCalls is a bot that trades on calls people tag it with. It checks every call against the market, trades the strong ones with its own fund, and
          pays the caller half of the profit.
        </p>
        <div className="mt-7 flex flex-col gap-2 sm:flex-row">
          <Button asChild size="lg" className="h-11 px-5">
            <Link to="/call">Make a call</Link>
          </Button>
          <Button asChild size="lg" variant="outline" className="h-11 px-5">
            <Link to="/create">Create your own bot</Link>
          </Button>
        </div>
      </section>

      <Section title="The official bot" aside={<Link to="/bot" className="underline-offset-4 hover:underline">Rules and full record</Link>}>
        {stats.error ? <LoadError /> : <StatBoard stats={stats.data} loading={stats.loading} />}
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
            The first call the bot judges shows here, with the numbers it judged on. <Link to="/call" className="underline underline-offset-4">Be the first caller.</Link>
          </Blank>
        )}
      </Section>

      <Section title="How it works">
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

import { CREATE_OPEN } from "@/lib/create-open"
import { useMemo } from "react"
import { Link } from "react-router"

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
  const { byCall } = useTradesByCall()

  return (
    <SiteShell>
      <section className="pt-4 sm:pt-10">
        {soon ? (
          <p className="mb-4 inline-block rounded-sm border border-dashed border-input px-2 py-1 font-mono text-xs tracking-widest uppercase">Coming soon</p>
        ) : null}
        <h1 className="text-6xl leading-[1.02] sm:text-8xl">
          Shill me <em>a trade.</em>
        </h1>
        <p className="mt-5 max-w-prose text-lg leading-relaxed text-muted-foreground">
          A good call on X makes money for everyone but the caller. Shill Me is a fund manager that trades on calls people tag it with. It checks every call
          against the market, trades the strong ones with its own fund, and pays the caller half of the profit.
        </p>
        {soon ? (
          <p className="mt-3 max-w-prose text-lg leading-relaxed">
            Shill Me is coming soon. It is not taking calls yet.
            {handle ? (
              <>
                {" "}
                <span className="font-medium">@{handle}</span> is the account to tag on X once it opens.
              </>
            ) : null}
          </p>
        ) : null}
      </section>

      <Section title={soon ? "Get ready to call" : "Make a call"} aside={<Link to="/create" className="underline-offset-4 hover:underline">{CREATE_OPEN ? "Or create your own bot" : "Your own bot: coming soon"}</Link>}>
        <CallGuide />
      </Section>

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

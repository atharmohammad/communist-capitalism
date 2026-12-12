import { useMemo } from "react"
import { Link } from "react-router"

import { pickLiveTrades } from "@/components/live-trade"
import { CallsFeed, Rail, TradeTicket } from "@/components/home-board"
import { CallGuide } from "@/components/call-guide"
import { DownArrow, HowRow, PotNumbers } from "@/components/opening"
import { PeoplesPot, potNow } from "@/components/peoples-pot"
import { Blank, LoadError } from "@/components/receipts"
import { Skeleton } from "@/components/ui/skeleton"
import { Section, SiteShell } from "@/components/site-shell"
import { useLive } from "@/hooks/use-live"
import { useSold } from "@/hooks/use-sold"
import { BOT_HANDLE, OFFICIAL, notOpenYet, type Bot, type Stats, type Trade } from "@/lib/data"

export function useTradesByCall() {
  const trades = useLive<Trade[]>("trades", { sort: { openedAt: -1 }, limit: 200 })
  // A trade whose sale is on chain shows as closing at once, before its result is written.
  const data = useSold(trades.data)
  const byCall = useMemo(() => new Map((data ?? []).map((t) => [t.callId, t])), [data])
  return { ...trades, data, byCall }
}

export function Home() {
  const bot = useLive<Bot>(`bots/${OFFICIAL}`)
  const handle = bot.data?.xHandle || BOT_HANDLE
  const stats = useLive<Stats>(`stats/${OFFICIAL}`)
  const soon = notOpenYet(bot.data) && !stats.data?.goalReachedAt
  const { byCall, data: trades, loading: tradesLoading, error: tradesError } = useTradesByCall()
  const live = useMemo(() => pickLiveTrades(trades), [trades])
  const shown = useMemo(() => [...live.closing, ...live.open], [live])
  const pot = potNow(stats.data, live.open)

  return (
    <SiteShell>
      {/* The opening: one laptop screen. */}
      <section className="flex flex-col md:min-h-[calc(100svh-7.5rem)] md:justify-between">
        <div className="grid items-end gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,24rem)] md:gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,27rem)]">
          <div>
            {soon ? <p className="mb-3 inline-block border-2 border-foreground bg-foreground px-2 pt-1 pb-0.5 font-heading text-sm tracking-widest text-background uppercase">Coming soon</p> : null}
            <h1 className="text-[2.75rem] leading-[0.98] sm:text-6xl md:text-5xl lg:text-[3.25rem] xl:text-[4.75rem]">
              <span className="lg:whitespace-nowrap">We gave an X bot <span className="text-primary">$100</span>.</span>{" "}
              <br className="hidden lg:block" />
              <span className="lg:whitespace-nowrap">Goal: <span className="text-primary">$100,000</span>.</span>
            </h1>
            <p className="mt-4 max-w-[34rem] text-lg leading-snug font-bold sm:text-xl lg:text-[1.375rem]">
              Tweet @{handle} a trade. If it wins, you own a share of the $100,000.
            </p>
          </div>
          <PotNumbers pot={stats.error ? null : pot} />
        </div>
        <div className="mt-8 md:mt-6">
          <HowRow handle={handle} />
          <DownArrow to="pot" />
        </div>
      </section>

      <Section id="pot" title="The people's pot" aside={<Link to="/bot" className="underline underline-offset-4 hover:text-primary">Rules and full record</Link>}>
        {stats.error ? <LoadError /> : <PeoplesPot stats={stats.data} open={live.open} loading={stats.loading} />}
      </Section>

      <Section
        title="The people's trades"
        aside={[live.open.length ? `${live.open.length} open` : null, live.closing.length ? `${live.closing.length} closing` : null].filter(Boolean).join(" · ") || (live.last ? "Nothing open. The last one:" : undefined)}
      >
        {shown.length ? (
          <Rail count={shown.length}>
            {shown.map((trade) => (
              <TradeTicket key={trade.id} trade={trade} single={shown.length === 1} />
            ))}
          </Rail>
        ) : live.last ? (
          <Rail count={1}>
            <TradeTicket trade={live.last} single />
          </Rail>
        ) : tradesError ? (
          <LoadError />
        ) : tradesLoading || trades === undefined ? (
          <Skeleton className="h-40 w-full" />
        ) : (
          <Blank title="No trades yet">The first call @{handle} takes shows here, live.</Blank>
        )}
      </Section>

      <Section title="All calls">
        <CallsFeed byCall={byCall} />
      </Section>

      <Section title="Join the party" aside="Free. Nobody but the creator puts money in.">
        <CallGuide className="max-w-xl" />
      </Section>
    </SiteShell>
  )
}

import { useMemo } from "react"
import { Link } from "react-router"

import { pickLiveTrades } from "@/components/live-trade"
import { CallsFeed, Rail, Scoreboard, TradeTicket, openPnl } from "@/components/home-board"
import { CallGuide } from "@/components/call-guide"
import { Blank, LoadError } from "@/components/receipts"
import { Skeleton } from "@/components/ui/skeleton"
import { Section, SiteShell } from "@/components/site-shell"
import { useLive } from "@/hooks/use-live"
import { useSold } from "@/hooks/use-sold"
import { BOT_HANDLE, OFFICIAL, notOpenYet, pct, type Bot, type Stats, type Trade } from "@/lib/data"

const steps: [string, string][] = [
  ["It checks the market", "Candles, volume, who is buying, and the hard rules. A strong argument does not replace them."],
  ["It says yes or no", "A short reply on X. The full reasons and numbers are on the call's page here. A yes becomes a trade from the shared fund."],
  ["A win grows your share", "A winning call adds its percent gain to your score. A loss adds nothing and takes nothing away. At $100,000, the whole pot is paid out by share. Then the bot stops."],
]

export function useTradesByCall() {
  const trades = useLive<Trade[]>("trades", { sort: { openedAt: -1 }, limit: 200 })
  // A trade whose sale is on chain shows as closing at once, before its result is written.
  const data = useSold(trades.data)
  const byCall = useMemo(() => new Map((data ?? []).map((t) => [t.callId, t])), [data])
  return { ...trades, data, byCall }
}

/** "1 trade open · $5 in · -0.7%": what the fund has in open trades now, with a pulsing dot. Nothing when nothing is open. */
function LiveLine({ open }: { open: Trade[] }) {
  if (!open.length) return null
  const size = open.reduce((s, t) => s + (t.sizeUsd ?? 0), 0)
  const pnl = open.reduce((s, t) => s + (openPnl(t) ?? 0), 0)
  const move = size ? (pnl / size) * 100 : null
  const dollars = "$" + size.toLocaleString("en-US", { maximumFractionDigits: Number.isInteger(size) ? 0 : 2 })
  return (
    <p className="mt-4 flex items-center gap-2 font-mono text-sm text-muted-foreground" aria-live="polite">
      <span className="relative flex size-2.5" aria-hidden>
        <span className="absolute inline-flex size-full animate-ping rounded-full bg-success opacity-60" />
        <span className="relative inline-flex size-2.5 rounded-full bg-success" />
      </span>
      <span>
        {open.length} {open.length === 1 ? "trade" : "trades"} open · {dollars} in ·{" "}
        <span className={move == null ? undefined : move > 0 ? "text-success" : move < 0 ? "text-destructive" : undefined}>{pct(move)}</span>
      </span>
    </p>
  )
}

export function Home() {
  const bot = useLive<Bot>(`bots/${OFFICIAL}`)
  const handle = bot.data?.xHandle || BOT_HANDLE
  const stats = useLive<Stats>(`stats/${OFFICIAL}`)
  const soon = notOpenYet(bot.data) && !stats.data?.goalReachedAt
  const { byCall, data: trades, loading: tradesLoading, error: tradesError } = useTradesByCall()
  const live = useMemo(() => pickLiveTrades(trades), [trades])
  const shown = useMemo(() => [...live.closing, ...live.open], [live])

  return (
    <SiteShell>
      <section className="grid items-start gap-6 sm:pt-6 md:grid-cols-[minmax(0,1fr)_27rem] md:gap-8">
        <div>
          {soon ? (
            <p className="mb-3 inline-block rounded-sm border border-dashed border-input px-2 py-1 font-mono text-xs tracking-widest uppercase">Coming soon</p>
          ) : null}
          <h1 className="text-5xl leading-[1.02] sm:text-7xl md:text-6xl lg:text-7xl">
            $100 to $100,000. <em>Together.</em>
          </h1>
          <p className="mt-3 max-w-prose text-lg leading-snug text-muted-foreground">
            One shared fund, and anyone can steer it. Tag <span className="font-medium text-foreground">@{handle}</span> on X with a trade. A win grows your
            share of the pot. It costs you nothing.
          </p>
          <LiveLine open={live.open} />
        </div>
        <CallGuide />
      </section>

      <Section title="The fund's profit and loss" aside={<Link to="/bot" className="underline-offset-4 hover:underline">Rules and full record</Link>}>
        {stats.error ? <LoadError /> : <Scoreboard stats={stats.data} open={live.open} loading={stats.loading} />}
      </Section>

      <Section
        title={live.open.length ? "Open trades" : live.closing.length ? "Closing" : "Last trade"}
        aside={[live.open.length ? `${live.open.length} open` : null, live.closing.length ? `${live.closing.length} closing` : null].filter(Boolean).join(" · ") || (live.last ? "Nothing open right now" : undefined)}
      >
        {shown.length ? (
          <Rail count={shown.length}>
            {shown.map((trade) => (
              <TradeTicket key={trade.id} trade={trade} single={shown.length === 1} />
            ))}
          </Rail>
        ) : live.last ? (
          <TradeTicket trade={live.last} single />
        ) : tradesError ? (
          <LoadError />
        ) : tradesLoading || trades === undefined ? (
          <Skeleton className="h-40 w-full" />
        ) : (
          <Blank title="No trades yet">The first call @{handle} takes shows here as a receipt, live.</Blank>
        )}
      </Section>

      <Section title="All calls and the fund manager's replies">
        <CallsFeed byCall={byCall} />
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

import { useMemo } from "react"
import { Link } from "react-router"

import { CallsList } from "@/components/calls-list"
import { ShareTable } from "@/components/comrades"
import { Hero, Ticker } from "@/components/film"
import { HowToJoin } from "@/components/how-to-join"
import { JoinCard } from "@/components/join-card"
import { PotReport } from "@/components/pot-report"
import { Foot, Places } from "@/components/site-shell"
import { TradeCard, pickTrades } from "@/components/trade-cards"
import { UserButton } from "@/components/user-button"
import { useLive } from "@/hooks/use-live"
import { useSold } from "@/hooks/use-sold"
import { BOT_HANDLE, OFFICIAL, type Bot, type Stats, type Trade } from "@/lib/data"
import { inTrades, potNow } from "@/lib/pot"

export function useTradesByCall() {
  const trades = useLive<Trade[]>("trades", { sort: { openedAt: -1 }, limit: 200 })
  // A trade whose sale is on chain shows as closing at once, before its result is written.
  const data = useSold(trades.data)
  const byCall = useMemo(() => new Map((data ?? []).map((t) => [t.callId, t])), [data])
  return { ...trades, data, byCall }
}

/**
 * The home page, in the reference's order: the film, the bulletin, how it works, the people's pot, the people's
 * trades, all calls, comrades, how to join. Every number under the film is the record, live.
 */
export function Home() {
  const bot = useLive<Bot>(`bots/${OFFICIAL}`)
  const handle = bot.data?.xHandle || BOT_HANDLE
  const stats = useLive<Stats>(`stats/${OFFICIAL}`)
  const { byCall, data: trades, loading: tradesLoading, error: tradesError } = useTradesByCall()
  const live = useMemo(() => pickTrades(trades), [trades])
  const held = useMemo(() => inTrades(trades), [trades])
  const pot = stats.error ? null : potNow(stats.data, held)
  const stopped = !!stats.data?.goalReachedAt

  return (
    <div className="nr" id="top">
      <Hero handle={handle} pot={pot} trades={trades} stopped={stopped} />
      <Ticker pot={pot} won={stats.data ? (stats.data.wins ?? 0) : null} stopped={stopped} />
      <div className="strip">
        <Places />
        <div className="me">
          <UserButton />
        </div>
      </div>

      <main>
        <section className="sec how" id="how">
          <div className="wrap">
            <div className="kick">Reel 2. How it works.</div>
            <ol className="how3">
              <li><span className="n">1</span><div><h3>Tweet a trade at the bot</h3><p>Tag @{handle}. $0. No sign-up.</p></div></li>
              <li><span className="n">2</span><div><h3>The bot checks live data</h3><p>If it likes the trade, it buys with the pot.</p></div></li>
              <li><span className="n">3</span><div><h3>If it wins, you earn a share</h3><p>At $100,000 the whole pot is paid out.</p></div></li>
            </ol>
          </div>
        </section>

        <section className="sec" id="pot">
          <div className="wrap">
            <div className="kick">Reel 3. Production report.</div>
            <h2>The people's pot</h2>
            <p className="lede">One pot of real money. Everyone can see it. The bot is the only one who can spend it. <Link to="/bot" className="underline underline-offset-4">Rules and full record.</Link></p>
            {stats.error ? <p className="empty">This did not load. Check your connection and reload the page.</p> : <PotReport stats={stats.data} open={held} loading={stats.loading} />}
          </div>
        </section>

        <section className="sec" id="trades">
          <div className="wrap">
            <div className="kick">Reel 4. On the floor.</div>
            <h2>The people's trades</h2>
            <p className="lede">Trades the bot took with the pot. Each one carries the name of the comrade who called it.</p>
            {live.shown.length ? (
              <div className="trades" role="region" aria-label="The people's trades, open ones first, then newest first. Scroll sideways for older trades." tabIndex={0}>
                {live.shown.map((trade) => <TradeCard key={trade.id} trade={trade} />)}
              </div>
            ) : tradesError ? (
              <p className="empty">This did not load. Check your connection and reload the page.</p>
            ) : tradesLoading || trades === undefined ? (
              <p className="empty">Reading the floor…</p>
            ) : (
              <p className="empty"><b>No trades yet</b>The first call @{handle} takes shows here, live.</p>
            )}
          </div>
        </section>

        <section className="sec" id="calls">
          <div className="wrap">
            <div className="kick">Reel 5. The timeline.</div>
            <h2>All calls</h2>
            <p className="lede">Every call sent to the bot, newest first, with what it said back.</p>
            <CallsList byCall={byCall} stats={stats.data} />
          </div>
        </section>

        <section className="sec" id="comrades">
          <div className="wrap">
            <div className="kick">Reel 6. The roll.</div>
            <h2>Comrades</h2>
            <ShareTable limit={10} />
          </div>
        </section>

        <HowToJoin />
      </main>
      <Foot />
      <JoinCard />
    </div>
  )
}

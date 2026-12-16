import { useEffect, useMemo, useRef } from "react"
import { Link } from "react-router"

import { Emblem } from "@/components/emblem"
import { Facts } from "@/components/facts"
import { setBanner, startReel } from "@/film/reel"
import reel from "@/film/reel.svg.html?raw"
import { bannerFor } from "@/lib/banner"
import { potUsd, type Trade } from "@/lib/data"
import { GOAL_LINE } from "@/lib/shares"

/** Opens X with the bot's tag typed, ready for a trade. */
export const tweetUrl = (handle: string) => `https://x.com/intent/post?text=${encodeURIComponent("@" + handle + " ")}`

/**
 * The opening: the strip (name, the live pot, the goal, the cost, the count of calls, the red button) and under it the newsreel film.
 * The film is the design reference's, as it is: its drawing (src/film/reel.svg.html) and its clock (src/film/reel.js).
 * It acts out one example call. The figure on the parade's banner is real: the open trade now, else the best win.
 */
export function Hero({ handle, pot, trades, stopped }: { handle: string; pot: number | null; trades?: Trade[] | null; stopped?: boolean }) {
  const film = useRef<HTMLDivElement>(null)
  // The drawing goes in once and React never touches it again: the film's clock moves its parts itself.
  const drawing = useMemo(() => ({ __html: reel }), [])
  useEffect(() => startReel(), [])
  const { line, figure } = bannerFor(trades)
  useEffect(() => setBanner(line, figure), [line, figure])
  return (
    <header className="hero">
      <Link className="brand ru" to="/" aria-label="Communist Capitalism">
        <Emblem />
        <span>Communist Capitalism</span>
      </Link>
      <Facts pot={pot} />
      <a className="cta ru" href={tweetUrl(handle)} target="_blank" rel="noopener noreferrer" aria-disabled={stopped || undefined}>
        Tweet @{handle}
      </a>
      <div className="film" id="film" ref={film}>
        <div className="weave" id="weave" dangerouslySetInnerHTML={drawing} />
        <canvas className="fx" id="grain" />
        <div className="gate" />
      </div>
    </header>
  )
}

/** The bulletin under the film. The first four lines are the record; the rest are the reference's jokes. */
export function Ticker({ pot, won, stopped }: { pot: number | null; won: number | null; stopped?: boolean }) {
  const items = [
    // Once the goal is recorded the bulletin leads with the goal line, the same one the bot tweeted.
    ...(stopped ? [GOAL_LINE] : []),
    `Pot: ${pot == null ? "$-" : potUsd(pot)}`,
    "Goal: $100,000",
    "Cost to call: $0",
    `Calls won: ${won ?? "-"}`,
    "Queue to tweet: none",
    "Committee of one bot now in session",
    "Carrots: strong buy",
    "Opening bell rung by a rabbit",
    "Five year plan shortened to one tweet",
    "Morale: sideways",
    "Bread: not listed",
    "Ownership of the pot: everyone",
  ]
  return (
    <div className="tick" aria-hidden="true">
      <div className="run">
        {[0, 1].map((k) => items.map((t) => <span key={k + t}>{t}</span>))}
      </div>
    </div>
  )
}

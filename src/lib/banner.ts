// What the parade's banner in the film says. Every figure comes from the record, never from an example.
import { tradeReturnPct, type Trade } from "./data.ts"

const figure = (pct: number) => {
  const r = Math.abs(pct).toFixed(1)
  return (Number(r) === 0 ? "" : pct < 0 ? "-" : "+") + r + "%"
}

/**
 * The newest open trade at its last price, up or down. With none open, the best closed win. With no win either, or
 * before the record has loaded, the goal.
 */
export function bannerFor(trades: Trade[] | null | undefined): { line: string; figure: string } {
  const all = trades ?? []
  const open = all.filter((t) => t.status === "open").sort((a, b) => (b.openedAt ?? 0) - (a.openedAt ?? 0))[0]
  const now = open ? tradeReturnPct(open) : null
  if (now != null) {
    const text = figure(now)
    return { line: text.startsWith("+") ? "OUR TRADE IS UP" : text.startsWith("-") ? "OUR TRADE IS DOWN" : "OUR TRADE IS FLAT", figure: text }
  }
  // The bot's own recorded result after costs where there is one, as on the trade's card.
  const wins = all.filter((t) => t.status === "closed" && (t.pnlUsd ?? 0) > 0).map((t) => t.gainPct ?? tradeReturnPct(t)).filter((v): v is number => v != null && v > 0)
  return wins.length ? { line: "OUR BEST WIN", figure: figure(Math.max(...wins)) } : { line: "THE GOAL", figure: "$100,000" }
}

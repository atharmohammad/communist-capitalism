import { addTick, reached } from "./lib/calls"
import { prices } from "./lib/market"
import { perpPrices } from "./lib/phoenix"

// The trade watcher. Reads the price of every open trade and rings the agent when a trade
// reaches an alarm, its stop, its target or its time limit. It never trades.

const rows = (raw: any): any[] => (Array.isArray(raw) ? raw : raw?.data || raw?.documents || [])
const RING_AGAIN_AFTER = 15 * 60

export default async function (_args: unknown, ctx: any) {
  const db = ctx.bounded
  const open = rows(await db.get("trades", { filter: { status: "open" }, limit: 30 }).catch(() => []))
  if (!open.length) return { ok: true, open: 0 }
  const key = (await ctx.secrets?.get?.("COINGECKO_API_KEY")) || null
  let quote: Record<string, number> = {}
  let priceError: string | null = null
  try {
    quote = await prices([...new Set(open.map((trade) => String(trade.mint)))], key)
  } catch (error) {
    priceError = error instanceof Error ? error.message : "prices_failed"
  }
  // A perp trade is watched at its own market's price; the spot price stands in when Phoenix does not answer.
  const perps = open.filter((trade) => trade.venue === "phoenix" && trade.perpSymbol)
  const perpQuote = perps.length ? await perpPrices(perps.map((trade) => String(trade.perpSymbol))) : {}
  const t = Math.floor(Date.now() / 1000)
  const rang: string[] = []
  for (const trade of open) {
    const id = trade.id || String(trade._id ?? "").split("/").pop()
    const price = (trade.venue === "phoenix" && trade.perpSymbol ? perpQuote[trade.perpSymbol] : null) ?? quote[trade.mint] ?? null
    const why = reached(trade, price, t)
    const update: Record<string, unknown> = {}
    if (price != null) {
      update.lastPrice = price
      update.lastCheckedAt = t
      update.ticks = addTick(trade.ticks, t - (trade.openedAt ?? t), price)
    }
    // Ring once per level, and again only if the trade is still waiting 15 minutes later.
    if (why && (trade.rangFor !== why || t - (trade.rangAt ?? 0) >= RING_AGAIN_AFTER)) {
      update.rangFor = why
      update.rangAt = t
      rang.push(`${id}:${why}`)
    }
    if (Object.keys(update).length) await db.set(`trades/${id}`, update).catch(() => null)
  }
  if (rang.length) {
    await db.set(`doorbells/alarm-${t}`, { kind: "alarm", count: rang.length, refs: rang.join(",").slice(0, 900), createdAt: t })
  }
  return { ok: true, open: open.length, rang: rang.length, ...(priceError ? { priceError } : {}) }
}

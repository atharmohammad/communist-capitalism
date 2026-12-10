import { marketData } from "./lib/market"
import { sizeAtOneX } from "./lib/phoenix"

// The numbers the bot judges a token on. Called by the bot's agent before it opens or closes a trade.
// With `sizeUsd`, it also answers the lots and margin a 1x perp of that size is opened with.
export default async function (args: { mint: string; fundUsd?: number; sizeUsd?: number }, ctx: any) {
  const key = (await ctx.secrets?.get?.("COINGECKO_API_KEY")) ?? ctx.env?.COINGECKO_API_KEY ?? null
  const usable = typeof key === "string" && key.length > 0 ? key : null
  try {
    const market = await marketData(String(args?.mint ?? "").trim(), usable, args?.fundUsd ?? null)
    const size = Number(args?.sizeUsd)
    const perp = market.venue?.phoenix?.listed && size > 0 ? { market: market.venue.phoenix.market, symbol: market.venue.phoenix.symbol, ...sizeAtOneX(market.venue.phoenix, size) } : null
    return { ok: true, market, ...(perp ? { perp } : {}) }
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "failed" }
  }
}

import { marketData, perpMarket, perpSymbolOf } from "./lib/market"
import { clampLeverage, sizePerp } from "./lib/phoenix"

// The numbers the bot judges a token on. Called by the bot's agent before it opens or closes a trade.
// With `sizeUsd` (the stake) and `leverage` (1 to 3, 1 when left out), it also answers the lots and margin a perp is opened with.
// A position above the token's size cap is refused: the cap is on stake x leverage.
// An asset traded as a perp alone (no Solana pool) is asked for by `perp` (its Phoenix symbol, "GOLD") or by `mint` "perp:GOLD".
export default async function (args: { mint?: string; perp?: string; fundUsd?: number; sizeUsd?: number; leverage?: number }, ctx: any) {
  const key = (await ctx.secrets?.get?.("COINGECKO_API_KEY")) ?? ctx.env?.COINGECKO_API_KEY ?? null
  const usable = typeof key === "string" && key.length > 0 ? key : null
  try {
    const mint = String(args?.mint ?? "").trim()
    const perpOnly = String(args?.perp ?? "").trim() || perpSymbolOf(mint)
    const market = perpOnly ? await perpMarket(perpOnly, args?.fundUsd ?? null, usable) : await marketData(mint, usable, args?.fundUsd ?? null)
    const size = Number(args?.sizeUsd)
    const leverage = clampLeverage(args?.leverage)
    const perp = market.venue?.phoenix?.listed && size > 0 ? { market: market.venue.phoenix.market, symbol: market.venue.phoenix.symbol, ...sizePerp(market.venue.phoenix, size, leverage) } : null
    if (perp) {
      // The fund cap is on the stake; the pool and perp book caps are on the whole position (stake x leverage).
      const r = market.hardRules
      const p = market.venue.phoenix
      const overFund = r?.maxSizeByFundUsd != null && perp.marginUsd > r.maxSizeByFundUsd
      const overPool = r?.maxSizeByPoolUsd != null && perp.notionalUsd > r.maxSizeByPoolUsd
      Object.assign(perp, {
        overCap: overFund || overPool,
        maxPositionUsd: { byPool: r?.maxSizeByPoolUsd ?? null, long: p.maxLongUsd ?? null, short: p.maxShortUsd ?? null },
        note: "Never open one marked overCap, and never a position (notionalUsd) above maxPositionUsd for its side. The stake is never above the fund.",
      })
    }
    return { ok: true, market, ...(perp ? { perp } : {}) }
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "failed" }
  }
}

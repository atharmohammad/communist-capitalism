// Phoenix perps: whether a token has a perp market there, and that market's numbers.
// Read only. The trade itself is opened and closed from the treasury by the bot's agent.

export const PHOENIX_API = "https://perp-api.phoenix.trade"
/** A short is refused when the perp's price is further than this from the token's spot price. */
export const MAX_BASIS_PCT = 5
const LIST_TTL_MS = 10 * 60_000
// CoinGecko names wrapped SOL apart from SOL; Phoenix lists SOL.
const SAME_COIN: Record<string, string> = { "wrapped-solana": "solana" }

let cache: { at: number; markets: any[] } | null = null

async function api(path: string): Promise<any> {
  const res = await fetch(PHOENIX_API + path, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(8000) })
  if (!res.ok) throw new Error(`phoenix ${res.status}`)
  return res.json()
}

async function markets(): Promise<any[]> {
  if (cache && Date.now() - cache.at < LIST_TTL_MS) return cache.markets
  const raw = await api("/v1/view/exchange/markets")
  const list: any[] = Array.isArray(raw) ? raw : (raw?.markets ?? [])
  if (!list.length) throw new Error("phoenix empty")
  cache = { at: Date.now(), markets: list }
  return list
}

/** Phoenix quotes some small-priced tokens per thousand: kBONK is 1000 BONK. */
export const unitOf = (symbol: string): number => (/^k[A-Z]/.test(symbol) ? 1000 : 1)

const num = (v: unknown): number | null => {
  const n = typeof v === "string" ? Number(v) : typeof v === "number" ? v : NaN
  return Number.isFinite(n) ? n : null
}
const round = (n: number | null, d = 2) => (n == null ? null : Number(n.toFixed(d)))

/** Dollars resting within 2% of the best price on one side of the book. */
function depthUsd(levels: unknown, worse: (price: number, best: number) => boolean): number | null {
  if (!Array.isArray(levels) || !levels.length) return null
  const best = num(levels[0]?.[0])
  if (best == null) return null
  let usd = 0
  for (const level of levels) {
    const price = num(level?.[0])
    const size = num(level?.[1])
    if (price == null || size == null || worse(price, best)) continue
    usd += price * size
  }
  return round(usd, 0)
}

export type PhoenixVenue = Record<string, any>

/**
 * The Phoenix perp for a token, matched by its CoinGecko id and never by its ticker,
 * because anyone can give a token any ticker. `{ listed: false }` when Phoenix has none.
 * Throws when Phoenix does not answer, so the caller can tell "no market" from "don't know".
 */
export async function phoenixVenue(coinGeckoId: string | null, spotUsd: number | null, depthShare: number): Promise<PhoenixVenue> {
  if (!coinGeckoId) return { listed: false, why: "the token has no CoinGecko listing to match a perp market by" }
  const id = SAME_COIN[coinGeckoId] ?? coinGeckoId
  const market = (await markets()).find((m) => m?.metadata?.coinGeckoId === id && m?.metadata?.assetClass === "crypto" && m?.marketStatus === "active")
  if (!market) return { listed: false }
  const symbol: string = market.symbol
  const unit = unitOf(symbol)
  const [stats, book] = await Promise.all([api(`/v1/market/${encodeURIComponent(symbol)}/stats/latest`), api(`/v1/view/orderbook/${encodeURIComponent(symbol)}`)])
  const mark = num(stats?.mark_price)
  if (mark == null || mark <= 0) throw new Error("phoenix no mark price")
  const perToken = mark / unit
  // One lot is this many of the market's own units (for kBONK, thousands of BONK).
  const lotUnits = Math.pow(10, -(num(market.baseLotsDecimals) ?? 0))
  const lotUsd = lotUnits * mark
  const bids = depthUsd(book?.bids, (p, best) => p < best * 0.98)
  const asks = depthUsd(book?.asks, (p, best) => p > best * 1.02)
  const basisPct = spotUsd ? round(((perToken - spotUsd) / spotUsd) * 100, 2) : null
  const priceAgrees = basisPct != null && Math.abs(basisPct) <= MAX_BASIS_PCT
  const oi = num(stats?.open_interest)
  return {
    listed: true,
    symbol,
    market: market.marketPubkey,
    unit,
    markPrice: mark,
    priceUsd: Number(perToken.toPrecision(6)),
    basisPct,
    maxBasisPct: MAX_BASIS_PCT,
    priceAgrees,
    funding: {
      hourlyPct: round((num(stats?.current_funding_rate) ?? 0) * 100, 4),
      eightHourPct: round((num(stats?.eight_hour_funding_rate) ?? 0) * 100, 4),
      note: "positive: longs pay shorts",
    },
    openInterestUsd: oi == null ? null : round(oi * mark, 0),
    volume24hUsd: round(num(stats?.day_volume_usd), 0),
    depth2PctUsd: { bids, asks },
    // The same 2% rule as a pool: a short sells into the bids, so its size is held to 2% of them.
    maxShortUsd: bids == null ? null : round(bids * depthShare, 2),
    maxLongUsd: asks == null ? null : round(asks * depthShare, 2),
    lotUsd: Number(lotUsd.toPrecision(6)),
    maxLeverageOffered: num(market.leverageTiers?.[0]?.maxLeverage),
    isolatedOnly: market.isolatedOnly === true,
  }
}

export const MAX_LEVERAGE = 3

/** A leverage as asked, held between 1x and the 3x cap. Anything unreadable is 1x. */
export function clampLeverage(asked: unknown): number {
  const n = Number(asked)
  if (!Number.isFinite(n) || n <= 1) return 1
  return Math.min(MAX_LEVERAGE, Math.round(n * 10) / 10)
}

/**
 * The lots and margin a perp is opened with. `stakeUsd` is the money put up (the margin); the position is
 * stake x leverage. At 1x the margin is the whole position, so a move under 100% cannot liquidate it.
 * At 3x a move of about a third against the trade can, so the stop must sit far inside that.
 */
export function sizePerp(venue: PhoenixVenue, stakeUsd: number, leverage: unknown = 1): { lots: number; notionalUsd: number; marginUsd: number; leverage: number; wipedAtMovePct: number } {
  const lev = clampLeverage(leverage)
  const lots = venue?.lotUsd > 0 ? Math.floor((stakeUsd * lev) / venue.lotUsd) : 0
  const notionalUsd = Number((lots * (venue?.lotUsd ?? 0)).toFixed(2))
  return { lots, notionalUsd, marginUsd: Number(stakeUsd.toFixed(2)), leverage: lev, wipedAtMovePct: Number((100 / lev).toFixed(1)) }
}

/** The price of one token on each named Phoenix market, for the trade watcher. */
export async function perpPrices(symbols: string[]): Promise<Record<string, number>> {
  const out: Record<string, number> = {}
  await Promise.all(
    [...new Set(symbols)].slice(0, 20).map(async (symbol) => {
      try {
        const mark = num((await api(`/v1/market/${encodeURIComponent(symbol)}/stats/latest`))?.mark_price)
        if (mark != null && mark > 0) out[symbol] = mark / unitOf(symbol)
      } catch {
        // Left out: the watcher falls back to the spot price for this trade.
      }
    })
  )
  return out
}

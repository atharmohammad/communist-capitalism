// Market numbers for one Solana token, from CoinGecko's onchain API.
// One object per token: what the bot stores with a call and reads again before a trade.

import { MAX_BASIS_PCT, MAX_LEVERAGE, perpCandles, perpVenue, phoenixVenue, sizePerp, type PerpCandle, type PhoenixVenue } from "./phoenix"

export const RULES = {
  liquidityFloorUsd: 50_000,
  minPoolAgeDays: 7,
  poolDepthShare: 0.02,
  // The cap on one trade is the fund itself (the creator removed the 20% cap on 2026-12-11).
  fundSharePerTrade: 1,
  // Perps only, by the fund manager's judgement of the call. Spot is always 1x.
  maxLeverage: MAX_LEVERAGE,
}

export const SOL_MINT = "So11111111111111111111111111111111111111112"
const MINT_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/

type Source = { base: string; header?: string }
const SOURCES = {
  pro: { base: "https://pro-api.coingecko.com/api/v3/onchain", header: "x-cg-pro-api-key" },
  demo: { base: "https://api.coingecko.com/api/v3/onchain", header: "x-cg-demo-api-key" },
  open: { base: "https://api.geckoterminal.com/api/v2" },
} satisfies Record<string, Source>

let chosen: keyof typeof SOURCES | null = null

async function get(path: string, key: string | null): Promise<any> {
  const order: (keyof typeof SOURCES)[] = chosen ? [chosen] : key ? ["pro", "demo", "open"] : ["open"]
  let last = "no source"
  for (const name of order) {
    const source: Source = SOURCES[name]
    const headers: Record<string, string> = { accept: "application/json" }
    if (source.header && key) headers[source.header] = key
    const res = await fetch(source.base + path, { headers })
    if (res.ok) {
      chosen = name
      return res.json()
    }
    last = `${name} ${res.status}`
    if (res.status === 404) throw new Error("not_found")
    // A key of the other plan, or none: try the next source.
    if (res.status !== 400 && res.status !== 401 && res.status !== 403 && res.status !== 429) break
  }
  throw new Error("market_unavailable: " + last)
}

const num = (v: unknown): number | null => {
  const n = typeof v === "string" ? Number(v) : typeof v === "number" ? v : NaN
  return Number.isFinite(n) ? n : null
}
const round = (n: number | null, d = 2) => (n == null ? null : Number(n.toFixed(d)))
const sig = (n: number | null) => (n == null ? null : Number(n.toPrecision(6)))

// `unfinished` marks the candle still being built: its volume and range cover only `secondsIn` of the period,
// so half a candle is never read as falling volume.
type Candle = { t: number; o: number; h: number; l: number; c: number; v: number; unfinished?: true; secondsIn?: number }

export function candles(raw: any, keep: number, periodSeconds: number, nowSeconds = Math.floor(Date.now() / 1000)): Candle[] {
  const list: number[][] = raw?.data?.attributes?.ohlcv_list ?? []
  return list
    .slice(0, keep)
    .map(([t, o, h, l, c, v]) => {
      const candle: Candle = { t, o: sig(o)!, h: sig(h)!, l: sig(l)!, c: sig(c)!, v: round(v, 0)! }
      if (t + periodSeconds > nowSeconds) Object.assign(candle, { unfinished: true, secondsIn: Math.max(0, nowSeconds - t) })
      return candle
    })
    .reverse()
}

type Window = { buys: number | null; sells: number | null; buyers: number | null; sellers: number | null; traders: number | null; volumeUsd: number | null }

/** The pool's own full counts for one window (`transactions.h1`, `.h24`): every trade in it, however busy the token. */
function windowCounts(tx: any, volume: unknown): Window | null {
  if (!tx) return null
  return { buys: num(tx.buys), sells: num(tx.sells), buyers: num(tx.buyers), sellers: num(tx.sellers), traders: num(tx.unique_traders), volumeUsd: round(num(volume), 0) }
}

/**
 * Who is trading. The hour and the day are the pool's full counts. The pool's latest 300 trades are kept only for
 * what the counts cannot say: the largest trades and the dollar split between buys and sells, with the minutes they cover.
 */
export function tradeFlow(a: any, list: any[], nowMs = Date.now()) {
  const hour = windowCounts(a?.transactions?.h1, a?.volume_usd?.h1)
  const day = windowCounts(a?.transactions?.h24, a?.volume_usd?.h24)
  let sample: any = null
  if (list.length) {
    const usd = (t: any) => num(t.volume_in_usd) ?? 0
    const all = list.map((t) => t.attributes ?? t)
    const oldest = Math.min(...all.map((t) => Date.parse(t.block_timestamp)).filter(Number.isFinite))
    const from = Math.max(oldest, nowMs - 3_600_000)
    const recent = all.filter((t) => Date.parse(t.block_timestamp) >= from)
    const buys = recent.filter((t) => t.kind === "buy")
    const sells = recent.filter((t) => t.kind === "sell")
    sample = {
      trades: recent.length,
      minutes: round((nowMs - from) / 60_000, 0),
      wholeHour: list.length < 300 || oldest <= nowMs - 3_600_000,
      buys: buys.length,
      sells: sells.length,
      buyUsd: round(buys.reduce((sum, t) => sum + usd(t), 0), 0),
      sellUsd: round(sells.reduce((sum, t) => sum + usd(t), 0), 0),
      largest: [...recent]
        .sort((x, y) => usd(y) - usd(x))
        .slice(0, 5)
        .map((t) => ({ kind: t.kind, usd: round(usd(t), 0), at: t.block_timestamp })),
    }
  }
  if (!hour && !day && !sample) return null
  return {
    // The hour's full counts, also under the names older records used.
    buys: hour?.buys ?? null,
    sells: hour?.sells ?? null,
    distinctBuyers: hour?.buyers ?? null,
    distinctSellers: hour?.sellers ?? null,
    hour,
    day,
    sample,
    note: sample
      ? `hour and day are the pool's full counts. sample is the pool's latest ${sample.trades} trades, covering ${sample.minutes} minutes${sample.wholeHour ? "" : ", less than the hour"}: use it for the largest trades and the dollar split, never as the count of buyers.`
      : "hour and day are the pool's full counts. The latest trades could not be read.",
  }
}

function rangePos(cs: Candle[], price: number): number | null {
  if (!cs.length) return null
  const hi = Math.max(...cs.map((c) => c.h))
  const lo = Math.min(...cs.map((c) => c.l))
  return hi > lo ? round((price - lo) / (hi - lo), 2) : null
}

export type Market = Record<string, any>

// ---- CoinGecko's coin endpoints: an asset with a Phoenix perp and no Solana pool (BTC, GOLD) ----

const COIN_SOURCES: Source[] = [
  { base: "https://pro-api.coingecko.com/api/v3", header: "x-cg-pro-api-key" },
  { base: "https://api.coingecko.com/api/v3", header: "x-cg-demo-api-key" },
]

/**
 * The CoinGecko coin a Phoenix market's own id stands for, or null when there is no honest one.
 * Crypto: the coin itself. Gold: CoinGecko has no price for raw gold, so the gold token Phoenix names is a stand-in and
 * is always said to be one. Stocks and funds: the ids Phoenix gives are thin tokenized copies, not the share, so none.
 */
export function coinMatch(venue: { symbol?: string; assetClass?: string | null; coinGeckoId?: string | null }): { id: string; standInFor: string | null } | null {
  const id = venue.coinGeckoId
  if (!id) return null
  if (venue.assetClass === "crypto") return { id, standInFor: null }
  if (venue.symbol === "GOLD" && (id === "tether-gold" || id === "pax-gold")) return { id, standInFor: "gold" }
  return null
}

export type CoinQuote = { id: string; symbol: string | null; name: string | null; standInFor: string | null; priceUsd: number; change: { h1: number | null; h24: number | null }; volume24hUsd: number | null; updatedAt: number | null }

/** One row of `/coins/markets` as the snapshot keeps it, or null when it is not the coin asked for or has no price. */
export function coinRow(raw: any, match: { id: string; standInFor: string | null }): CoinQuote | null {
  const c = (Array.isArray(raw) ? raw : []).find((x: any) => x?.id === match.id)
  const usd = num(c?.current_price)
  if (!c || usd == null || usd <= 0) return null
  const updated = Date.parse(c.last_updated ?? "")
  return {
    id: match.id,
    symbol: c.symbol ? String(c.symbol).toUpperCase() : null,
    name: c.name ?? null,
    standInFor: match.standInFor,
    priceUsd: sig(usd)!,
    change: { h1: round(num(c.price_change_percentage_1h_in_currency)), h24: round(num(c.price_change_percentage_24h_in_currency)) },
    volume24hUsd: round(num(c.total_volume), 0),
    updatedAt: Number.isFinite(updated) ? Math.floor(updated / 1000) : null,
  }
}

async function coinQuote(match: { id: string; standInFor: string | null }, key: string | null): Promise<CoinQuote | null> {
  let last = "no source"
  // The plan's own address first; without a key, the public address.
  for (const source of key ? COIN_SOURCES : [{ base: COIN_SOURCES[1].base }]) {
    const headers: Record<string, string> = { accept: "application/json" }
    if ("header" in source && source.header && key) headers[source.header] = key
    const res = await fetch(`${source.base}/coins/markets?vs_currency=usd&ids=${encodeURIComponent(match.id)}&price_change_percentage=1h,24h`, { headers, signal: AbortSignal.timeout(8000) })
    if (res.ok) return coinRow(await res.json(), match)
    last = String(res.status)
  }
  throw new Error("coin_unavailable: " + last)
}

/** The pool with the most volume in the last 24 hours; between equals, the one holding more. */
export function busiestPool(list: any[]): any | null {
  const rated = list.map((p: any) => ({ p, vol: num(p?.attributes?.volume_usd?.h24) ?? 0, liq: num(p?.attributes?.reserve_in_usd) ?? 0 }))
  rated.sort((a, b) => b.vol - a.vol || b.liq - a.liq)
  return rated[0]?.p ?? null
}

/** Everything the bot looks at for one token. Fields the data source does not return are listed in `missing`. */
export async function marketData(mint: string, key: string | null, fundUsd: number | null): Promise<Market> {
  if (!MINT_RE.test(mint)) throw new Error("bad_mint")
  const missing: string[] = []
  // The token is read from its busiest pool: the one with the most volume in the last 24 hours, where the real market
  // trades. A thin pool can show buyer and seller counts opposite to the main market's (SOL, 2026-12-14).
  const pools = await get(`/networks/solana/tokens/${mint}/pools?page=1&sort=h24_volume_usd_desc`, key)
  const top = busiestPool(pools?.data ?? [])
  if (!top) throw new Error("no_pool")
  const a = top.attributes
  const poolAddress: string = a.address
  const isBase = top.relationships?.base_token?.data?.id === `solana_${mint}`
  const price = num(isBase ? a.base_token_price_usd : a.quote_token_price_usd)
  const side = isBase ? "base" : "quote"

  const soft = <T,>(p: Promise<T>, name: string): Promise<T | null> =>
    p.catch(() => {
      missing.push(name)
      return null
    })
  const [c5raw, c15raw, tradesRaw, infoRaw, solRaw] = await Promise.all([
    soft(get(`/networks/solana/pools/${poolAddress}/ohlcv/minute?aggregate=5&limit=24&token=${side}`, key), "candles5m"),
    soft(get(`/networks/solana/pools/${poolAddress}/ohlcv/minute?aggregate=15&limit=96&token=${side}`, key), "candles15m"),
    soft(get(`/networks/solana/pools/${poolAddress}/trades`, key), "trades"),
    soft(get(`/networks/solana/tokens/${mint}/info`, key), "token"),
    mint === SOL_MINT ? Promise.resolve(null) : soft(get(`/networks/solana/tokens/${SOL_MINT}/pools?page=1&sort=h24_volume_usd_desc`, key), "context"),
  ])

  const c5 = candles(c5raw, 24, 300)
  const c15all = candles(c15raw, 96, 900)
  const c15 = c15all.slice(-32)
  const pc = a.price_change_percentage ?? {}
  const liquidityUsd = num(a.reserve_in_usd)
  const createdAt = a.pool_created_at ? Date.parse(a.pool_created_at) : NaN
  const ageDays = Number.isFinite(createdAt) ? round((Date.now() - createdAt) / 86_400_000, 1) : null
  const vol24 = num(a.volume_usd?.h24)
  const vol1 = num(a.volume_usd?.h1)
  const depth2 = liquidityUsd == null ? null : round(liquidityUsd * RULES.poolDepthShare, 0)

  const moves = c5.filter((c) => !c.unfinished).map((c) => ({ t: c.t, pct: c.o ? round(((c.c - c.o) / c.o) * 100, 2)! : 0 }))
  const largest = moves.sort((x, y) => Math.abs(y.pct) - Math.abs(x.pct))[0] ?? null

  const trades = tradeFlow(a, tradesRaw?.data ?? [])
  if (!a.transactions?.h1) missing.push("trades.hour")
  const holders = infoRaw?.data?.attributes?.holders ?? null
  const top10 = num(holders?.distribution_percentage?.top_10)
  if (infoRaw && top10 == null) missing.push("token.top10Share")
  missing.push("token.holderCountChange")

  // The perp venue. null means Phoenix (or the token's CoinGecko listing) could not be read: unknown, not "no market".
  let phoenix: PhoenixVenue | null = null
  if (!infoRaw) missing.push("venue.phoenix")
  else {
    try {
      phoenix = await phoenixVenue(infoRaw?.data?.attributes?.coingecko_coin_id ?? null, price, RULES.poolDepthShare)
    } catch {
      missing.push("venue.phoenix")
    }
  }

  const solAttr = busiestPool(solRaw?.data ?? [])?.attributes
  const maxByPool = depth2
  const maxByFund = fundUsd == null ? null : round(fundUsd * RULES.fundSharePerTrade, 2)
  const liqOk = liquidityUsd != null && liquidityUsd >= RULES.liquidityFloorUsd
  const ageOk = ageDays != null && ageDays >= RULES.minPoolAgeDays
  const maxSizeUsd = maxByPool == null ? null : maxByFund == null ? maxByPool : Math.min(maxByPool, maxByFund)
  // A short has to fit the pool rule, the fund rule and 2% of the perp's own bids.
  const shortOk = phoenix?.listed === true && phoenix.priceAgrees === true
  const maxShortUsd = !shortOk || maxSizeUsd == null || phoenix?.maxShortUsd == null ? null : Math.min(maxSizeUsd, phoenix.maxShortUsd)
  if (phoenix?.listed && maxShortUsd != null) phoenix.atMaxSize = sizePerp(phoenix, maxShortUsd)

  return {
    mint,
    symbol: infoRaw?.data?.attributes?.symbol ?? null,
    name: infoRaw?.data?.attributes?.name ?? a.name ?? null,
    at: Math.floor(Date.now() / 1000),
    price: {
      usd: sig(price),
      change: { m5: num(pc.m5), m15: num(pc.m15), h1: num(pc.h1), h6: num(pc.h6), h24: num(pc.h24) },
    },
    candles5m: c5,
    candles15m: c15,
    computed: {
      rangePos8h: price == null ? null : rangePos(c15, price),
      rangePos24h: price == null ? null : rangePos(c15all, price),
      volumeHourVsDayAvg: vol1 != null && vol24 ? round(vol1 / (vol24 / 24), 2) : null,
      largestCandleMove5m: largest,
    },
    trades,
    pool: { address: poolAddress, name: a.name ?? null, pickedBy: "volume24h", liquidityUsd: round(liquidityUsd, 0), ageDays, volume24hUsd: round(vol24, 0), depth2PctUsd: depth2 },
    token: { top10Share: top10, holders: num(holders?.count) },
    context: solAttr ? { solChange: { h1: num(solAttr.price_change_percentage?.h1), h24: num(solAttr.price_change_percentage?.h24) } } : null,
    venue: { spot: true, phoenix },
    hardRules: {
      liquidity: { pass: liqOk, value: round(liquidityUsd, 0), floor: RULES.liquidityFloorUsd },
      poolAge: { pass: ageOk, days: ageDays, floor: RULES.minPoolAgeDays },
      maxSizeUsd,
      maxSizeByPoolUsd: maxByPool,
      maxSizeByFundUsd: maxByFund,
      maxLeverage: RULES.maxLeverage,
      pass: liqOk && ageOk,
      // Phoenix first: a token with a perp there whose price agrees with spot is traded as a perp, long or short, at 1x to 3x.
      // The size caps are on the position (stake x leverage), so a leveraged stake is at most the cap divided by the leverage.
      // Without one a long is a spot swap and a short cannot be taken.
      long: { venue: shortOk ? "phoenix" : "spot", maxSizeUsd: !shortOk ? maxSizeUsd : maxSizeUsd == null || phoenix?.maxLongUsd == null ? null : Math.min(maxSizeUsd, phoenix.maxLongUsd) },
      short: { pass: liqOk && ageOk && shortOk && (maxShortUsd ?? 0) > 0, venue: shortOk ? "phoenix" : null, maxSizeUsd: maxShortUsd, maxSizeByPerpBookUsd: phoenix?.maxShortUsd ?? null },
    },
    missing,
    source: chosen,
  }
}

/** Prices for several mints in one request: what the trade watcher reads each minute. */
export async function prices(mints: string[], key: string | null): Promise<Record<string, number>> {
  const good = mints.filter((m) => MINT_RE.test(m)).slice(0, 30)
  if (!good.length) return {}
  const raw = await get(`/simple/networks/solana/token_price/${good.join(",")}`, key)
  const out: Record<string, number> = {}
  for (const [mint, value] of Object.entries(raw?.data?.attributes?.token_prices ?? {})) {
    const n = num(value)
    if (n != null) out[mint] = n
  }
  return out
}

/** Solana tokens a name, ticker or address could mean, each with the liquidity of its largest pool. */
export type FoundToken = { mint: string; symbol: string; name: string; /** Its deepest pool here. */ liquidityUsd: number; /** 24 hour volume, over every pool of it the search answered. */ volume24hUsd?: number }
export async function findTokens(query: string, key: string | null): Promise<FoundToken[]> {
  const raw = await get(`/search/pools?query=${encodeURIComponent(query.slice(0, 44))}&network=solana&include=base_token,quote_token&page=1`, key)
  const tokens = new Map<string, any>((raw?.included ?? []).filter((x: any) => x?.type === "token").map((x: any) => [x.id, x.attributes]))
  const out = new Map<string, FoundToken>()
  for (const pool of raw?.data ?? []) {
    const liq = num(pool?.attributes?.reserve_in_usd) ?? 0
    const traded = num(pool?.attributes?.volume_usd?.h24) ?? 0
    for (const side of ["base_token", "quote_token"]) {
      const t = tokens.get(pool?.relationships?.[side]?.data?.id)
      if (!t?.address || !MINT_RE.test(t.address)) continue
      const seen = out.get(t.address)
      out.set(t.address, { mint: t.address, symbol: String(t.symbol ?? ""), name: String(t.name ?? ""), liquidityUsd: Math.max(liq, seen?.liquidityUsd ?? 0), volume24hUsd: traded + (seen?.volume24hUsd ?? 0) })
    }
  }
  return [...out.values()]
}

/** The id of a token's CoinGecko listing, or null: how a Solana token is told apart from a well-known asset of the same ticker. */
export async function coinGeckoIdOf(mint: string, key: string | null): Promise<string | null> {
  if (!MINT_RE.test(mint)) return null
  const raw = await get(`/networks/solana/tokens/${mint}/info`, key)
  const id = raw?.data?.attributes?.coingecko_coin_id
  return typeof id === "string" && id ? id : null
}

// An asset traded as a perp alone: it has a Phoenix perp and no Solana pool (GOLD, BTC). The call and the trade keep it
// under "perp:<SYMBOL>" where a token keeps its mint address.
export const perpMint = (symbol: string) => `perp:${symbol}`
export const perpSymbolOf = (mint: unknown): string | null => (typeof mint === "string" && /^perp:[A-Za-z0-9]{1,16}$/.test(mint) ? mint.slice(5) : null)

const changePct = (cs: PerpCandle[], price: number, secondsBack: number, nowSeconds: number): number | null => {
  const from = cs.filter((c) => c.t <= nowSeconds - secondsBack).pop()
  return from?.c ? round(((price - from.c) / from.c) * 100, 2) : null
}

/**
 * Everything the bot looks at for an asset traded as a perp alone, in the shape of `marketData`. The asset's own price,
 * moves and 24 hour volume are CoinGecko's (`coin`), by the CoinGecko id Phoenix gives. The perp's price, funding, open
 * interest, book and candles are Phoenix's: CoinGecko's coin candles are 30 minutes at the finest, too coarse here.
 * The two prices are checked against each other, and more than 5% apart the perp is not traded. `coin` is null when
 * CoinGecko has no honest match or did not answer (`missing` says which). There is no pool, so the hard rules are read on the perp market: $50k of open interest where a pool needs
 * $50k of liquidity, the market listed for 7 days where a pool needs 7 days of age, and a position of at most 2% of
 * the order book's depth on its side. There are no buyer and seller wallet counts: `missing` says so.
 */
export async function perpMarket(symbol: string, fundUsd: number | null, key: string | null): Promise<Market> {
  const venue = await perpVenue(symbol, RULES.poolDepthShare)
  if (!venue) throw new Error("not_found")
  const match = coinMatch({ symbol, assetClass: venue.assetClass, coinGeckoId: venue.coinGeckoId })
  const [c5, c15, days, coin] = await Promise.all([
    perpCandles(symbol, "5m", 24),
    perpCandles(symbol, "15m", 96),
    perpCandles(symbol, "1d", 9),
    match ? coinQuote(match, key).catch(() => null) : null,
  ])
  const nowSeconds = Math.floor(Date.now() / 1000)
  const price: number = venue.priceUsd
  const mark = (cs: PerpCandle[], period: number) =>
    cs.map((c) => (c.t + period > nowSeconds ? { ...c, unfinished: true as const, secondsIn: Math.max(0, nowSeconds - c.t) } : c))
  const c15all = mark(c15, 900)
  const c15shown = c15all.slice(-32)
  const hourUsd = c15.filter((c) => c.t > nowSeconds - 3600).reduce((sum, c) => sum + c.v, 0)
  const dayUsd = venue.volume24hUsd ?? c15.reduce((sum, c) => sum + c.v, 0)
  const moves = c5.filter((c) => c.t + 300 <= nowSeconds).map((c) => ({ t: c.t, pct: c.o ? round(((c.c - c.o) / c.o) * 100, 2)! : 0 }))
  const largest = moves.sort((x, y) => Math.abs(y.pct) - Math.abs(x.pct))[0] ?? null
  // Listed at least as long as its oldest daily candle (nine are read, so this tops out a little over eight days).
  const ageDays = days.length ? round((Date.now() / 1000 - days[0].t) / 86_400, 1) : null
  const oi: number | null = venue.openInterestUsd ?? null
  const liqOk = oi != null && oi >= RULES.liquidityFloorUsd
  const ageOk = ageDays != null && ageDays >= RULES.minPoolAgeDays
  const maxByFund = fundUsd == null ? null : round(fundUsd * RULES.fundSharePerTrade, 2)
  const side = (book: number | null) => (book == null ? null : maxByFund == null ? book : Math.min(book, maxByFund))
  const maxLong = side(venue.maxLongUsd ?? null)
  const maxShort = side(venue.maxShortUsd ?? null)
  const { raw: _raw, coinGeckoId: _id, ...phoenix } = venue
  // null: there was nothing to check the perp's price against. Only a real disagreement stops a trade.
  const basisPct = coin ? round(((price - coin.priceUsd) / coin.priceUsd) * 100, 2) : null
  const priceAgrees = basisPct == null ? null : Math.abs(basisPct) <= MAX_BASIS_PCT
  const ok = liqOk && ageOk && venue.open && priceAgrees !== false
  Object.assign(phoenix, { listed: true, priceAgrees, basisPct, perpOnly: true })
  return {
    mint: perpMint(symbol),
    perpOnly: true,
    symbol,
    name: venue.name ?? symbol,
    at: nowSeconds,
    coin,
    // The perp's own price and moves: what a trade here is opened and closed at.
    price: {
      usd: sig(price),
      change: { m5: changePct(c5, price, 300, nowSeconds), m15: changePct(c5, price, 900, nowSeconds), h1: changePct(c15, price, 3600, nowSeconds), h6: changePct(c15, price, 21_600, nowSeconds), h24: changePct(c15, price, 85_500, nowSeconds) },
    },
    candles5m: mark(c5, 300),
    candles15m: c15shown,
    computed: {
      rangePos8h: rangePos(c15shown as Candle[], price),
      rangePos24h: rangePos(c15all as Candle[], price),
      volumeHourVsDayAvg: dayUsd ? round(hourUsd / (dayUsd / 24), 2) : null,
      largestCandleMove5m: largest,
    },
    trades: null,
    perpFlow: { tradesLastHour: c15.filter((c) => c.t > nowSeconds - 3600).reduce((sum, c) => sum + c.trades, 0), tradesLastDay: c15.reduce((sum, c) => sum + c.trades, 0), volumeLastHourUsd: hourUsd, note: "Trade counts and dollar volume on the perp market. A perp has no buyer and seller wallet counts." },
    pool: null,
    perpMarket: { symbol, market: venue.market, assetClass: venue.assetClass ?? null, open: venue.open, openInterestUsd: oi, volume24hUsd: venue.volume24hUsd ?? null, ageDays, depth2PctUsd: venue.depth2PctUsd ?? null },
    token: null,
    context: null,
    venue: { spot: false, phoenix },
    hardRules: {
      on: "perp market",
      liquidity: { pass: liqOk, value: oi, floor: RULES.liquidityFloorUsd, of: "open interest" },
      poolAge: { pass: ageOk, days: ageDays, floor: RULES.minPoolAgeDays, of: "perp market" },
      open: venue.open,
      priceAgrees,
      maxSizeUsd: maxLong == null || maxShort == null ? (maxLong ?? maxShort) : Math.min(maxLong, maxShort),
      maxSizeByPoolUsd: null,
      maxSizeByFundUsd: maxByFund,
      maxLeverage: RULES.maxLeverage,
      pass: ok,
      long: { venue: "phoenix", maxSizeUsd: maxLong },
      short: { pass: ok && (maxShort ?? 0) > 0, venue: "phoenix", maxSizeUsd: maxShort, maxSizeByPerpBookUsd: venue.maxShortUsd ?? null },
    },
    missing: ["trades.hour", "trades.buyers", "token.top10Share", "context", ...(match && !coin ? ["coin"] : [])],
    source: coin ? "coingecko+phoenix" : "phoenix",
  }
}

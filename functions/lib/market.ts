// Market numbers for one Solana token, from CoinGecko's onchain API.
// One object per token: what the bot stores with a call and reads again before a trade.

import { phoenixVenue, sizeAtOneX, type PhoenixVenue } from "./phoenix"

export const RULES = {
  liquidityFloorUsd: 50_000,
  minPoolAgeDays: 7,
  poolDepthShare: 0.02,
  // The cap on one trade is the fund itself (the creator removed the 20% cap on 2026-12-11).
  fundSharePerTrade: 1,
  leverage: 1,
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

type Candle = { t: number; o: number; h: number; l: number; c: number; v: number }

function candles(raw: any, keep: number): Candle[] {
  const list: number[][] = raw?.data?.attributes?.ohlcv_list ?? []
  return list
    .slice(0, keep)
    .map(([t, o, h, l, c, v]) => ({ t, o: sig(o)!, h: sig(h)!, l: sig(l)!, c: sig(c)!, v: round(v, 0)! }))
    .reverse()
}

function rangePos(cs: Candle[], price: number): number | null {
  if (!cs.length) return null
  const hi = Math.max(...cs.map((c) => c.h))
  const lo = Math.min(...cs.map((c) => c.l))
  return hi > lo ? round((price - lo) / (hi - lo), 2) : null
}

export type Market = Record<string, any>

/** Everything the bot looks at for one token. Fields the data source does not return are listed in `missing`. */
export async function marketData(mint: string, key: string | null, fundUsd: number | null): Promise<Market> {
  if (!MINT_RE.test(mint)) throw new Error("bad_mint")
  const missing: string[] = []
  const pools = await get(`/networks/solana/tokens/${mint}/pools?page=1`, key)
  const top = (pools?.data ?? [])
    .map((p: any) => ({ p, liq: num(p?.attributes?.reserve_in_usd) ?? 0 }))
    .sort((a: any, b: any) => b.liq - a.liq)[0]?.p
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
    mint === SOL_MINT ? Promise.resolve(null) : soft(get(`/networks/solana/tokens/${SOL_MINT}/pools?page=1`, key), "context"),
  ])

  const c5 = candles(c5raw, 24)
  const c15all = candles(c15raw, 96)
  const c15 = c15all.slice(-32)
  const pc = a.price_change_percentage ?? {}
  const liquidityUsd = num(a.reserve_in_usd)
  const createdAt = a.pool_created_at ? Date.parse(a.pool_created_at) : NaN
  const ageDays = Number.isFinite(createdAt) ? round((Date.now() - createdAt) / 86_400_000, 1) : null
  const vol24 = num(a.volume_usd?.h24)
  const vol1 = num(a.volume_usd?.h1)
  const depth2 = liquidityUsd == null ? null : round(liquidityUsd * RULES.poolDepthShare, 0)

  const moves = c5.map((c) => ({ t: c.t, pct: c.o ? round(((c.c - c.o) / c.o) * 100, 2)! : 0 }))
  const largest = moves.sort((x, y) => Math.abs(y.pct) - Math.abs(x.pct))[0] ?? null

  let trades: any = null
  const list: any[] = tradesRaw?.data ?? []
  if (list.length) {
    const hourAgo = Date.now() - 3_600_000
    const recent = list
      .map((t) => t.attributes)
      .filter((t) => Date.parse(t.block_timestamp) >= hourAgo)
    const buys = recent.filter((t) => t.kind === "buy")
    const sells = recent.filter((t) => t.kind === "sell")
    const usd = (t: any) => num(t.volume_in_usd) ?? 0
    trades = {
      buys: buys.length,
      sells: sells.length,
      buyUsd: round(buys.reduce((s, t) => s + usd(t), 0), 0),
      sellUsd: round(sells.reduce((s, t) => s + usd(t), 0), 0),
      distinctBuyers: new Set(buys.map((t) => t.tx_from_address)).size,
      largest: recent
        .sort((x, y) => usd(y) - usd(x))
        .slice(0, 5)
        .map((t) => ({ kind: t.kind, usd: round(usd(t), 0), at: t.block_timestamp })),
      sample: list.length >= 300 ? "the pool's latest 300 trades; a busy hour can hold more" : "all trades in the hour",
    }
  }
  const tx1 = a.transactions?.h1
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

  const solAttr = (solRaw?.data ?? [])[0]?.attributes
  const maxByPool = depth2
  const maxByFund = fundUsd == null ? null : round(fundUsd * RULES.fundSharePerTrade, 2)
  const liqOk = liquidityUsd != null && liquidityUsd >= RULES.liquidityFloorUsd
  const ageOk = ageDays != null && ageDays >= RULES.minPoolAgeDays
  const maxSizeUsd = maxByPool == null ? null : maxByFund == null ? maxByPool : Math.min(maxByPool, maxByFund)
  // A short has to fit the pool rule, the fund rule and 2% of the perp's own bids.
  const shortOk = phoenix?.listed === true && phoenix.priceAgrees === true
  const maxShortUsd = !shortOk || maxSizeUsd == null || phoenix?.maxShortUsd == null ? null : Math.min(maxSizeUsd, phoenix.maxShortUsd)
  if (phoenix?.listed && maxShortUsd != null) phoenix.atMaxSize = sizeAtOneX(phoenix, maxShortUsd)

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
    trades: trades ?? (tx1 ? { buys: tx1.buys, sells: tx1.sells, distinctBuyers: tx1.buyers ?? null } : null),
    pool: { address: poolAddress, name: a.name ?? null, liquidityUsd: round(liquidityUsd, 0), ageDays, volume24hUsd: round(vol24, 0), depth2PctUsd: depth2 },
    token: { top10Share: top10, holders: num(holders?.count) },
    context: solAttr ? { solChange: { h1: num(solAttr.price_change_percentage?.h1), h24: num(solAttr.price_change_percentage?.h24) } } : null,
    venue: { spot: true, phoenix },
    hardRules: {
      liquidity: { pass: liqOk, value: round(liquidityUsd, 0), floor: RULES.liquidityFloorUsd },
      poolAge: { pass: ageOk, days: ageDays, floor: RULES.minPoolAgeDays },
      maxSizeUsd,
      maxSizeByPoolUsd: maxByPool,
      maxSizeByFundUsd: maxByFund,
      leverage: RULES.leverage,
      pass: liqOk && ageOk,
      // Phoenix first: a token with a perp there whose price agrees with spot is traded as a 1x perp, long or short.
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

/** Solana tokens a name or ticker could mean, each with the liquidity of its largest pool. */
export async function findTokens(query: string, key: string | null): Promise<{ mint: string; symbol: string; name: string; liquidityUsd: number }[]> {
  const raw = await get(`/search/pools?query=${encodeURIComponent(query.slice(0, 40))}&network=solana&include=base_token,quote_token&page=1`, key)
  const tokens = new Map<string, any>((raw?.included ?? []).filter((x: any) => x?.type === "token").map((x: any) => [x.id, x.attributes]))
  const out = new Map<string, { mint: string; symbol: string; name: string; liquidityUsd: number }>()
  for (const pool of raw?.data ?? []) {
    const liq = num(pool?.attributes?.reserve_in_usd) ?? 0
    for (const side of ["base_token", "quote_token"]) {
      const t = tokens.get(pool?.relationships?.[side]?.data?.id)
      if (!t?.address || !MINT_RE.test(t.address)) continue
      const seen = out.get(t.address)
      if (!seen || liq > seen.liquidityUsd) out.set(t.address, { mint: t.address, symbol: String(t.symbol ?? ""), name: String(t.name ?? ""), liquidityUsd: liq })
    }
  }
  return [...out.values()]
}

// The receipts on a call's page: the figures in the market snapshot stored with the call, each under the endpoint it
// was read from. Nothing is fetched and nothing is filled in: a figure the snapshot does not hold is left out.
// The endpoints are the ones `functions/lib/market.ts` and `functions/lib/phoenix.ts` call.

export type Receipt = { endpoint: string; from: "CoinGecko" | "Phoenix"; rows: [label: string, value: string][] }
export type Receipts = {
  /** Who the numbers are credited to. A perp traded alone has no Solana pool: its own numbers are Phoenix's, and the asset's are CoinGecko's when the snapshot holds them. */
  source: "CoinGecko" | "Phoenix" | "CoinGecko and Phoenix"
  /** The coin whose numbers stand in for an asset CoinGecko has no price for (a gold token for gold). */
  standIn: { coin: string; for: string } | null
  symbol: string | null
  pool: string | null
  busiest: boolean
  /** When the snapshot was read, "2026-12-15 15:13 UTC". One read, one time. */
  readAt: string | null
  groups: Receipt[]
}

type Candle = { t: number; o: number; h: number; l: number; c: number; v: number; unfinished?: boolean }

const SOL = "So11111111111111111111111111111111111111112"
const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v)
const whole = (v: number) => "$" + Math.round(v).toLocaleString("en-US")
const count = (v: number) => v.toLocaleString("en-US")
/** A price with every digit that was stored: the verdict quotes these, so they are not rounded again. */
const price = (v: number) => "$" + v.toLocaleString("en-US", { maximumFractionDigits: 12 })
const pct = (v: number) => (v > 0 ? "+" : "") + v + "%"
const iso = (s: number) => new Date(s * 1000).toISOString()

/** The verdict's own words, without the line of numbers the code adds under the quick look: that line quotes no candle. */
const ownWords = (text: string) =>
  text
    .split("\n")
    .filter((line) => !/^The numbers at the quick look \(/.test(line) && !/, a perp traded alone \(no Solana pool/.test(line))
    .join("\n")

type Figure = { value: number; step: number; digits: number; plain: boolean }

/** The figures in a piece of text. `step` is the last digit's worth: "$5.1k" is 5100, give or take half of 100. */
function figures(text: string): Figure[] {
  const out: Figure[] = []
  for (const m of text.matchAll(/(?<![\w.:])\$?(\d[\d,]*(?:\.\d+)?)([kKmM](?![a-zA-Z]))?(?![\d:%x])/g)) {
    const raw = m[1].replace(/,/g, "")
    const unit = m[2] ? (m[2].toLowerCase() === "k" ? 1e3 : 1e6) : 1
    const decimals = raw.split(".")[1]?.length ?? 0
    out.push({ value: Number(raw) * unit, step: unit / 10 ** decimals, digits: raw.replace(".", "").replace(/^0+/, "").length, plain: unit === 1 })
  }
  return out
}

/**
 * The candles a verdict quotes, out of the 15 and 5 minute ones stored with the call. A candle counts when the verdict
 * gives its time with one of its figures in the same sentence, or gives one of its figures exactly (a price to five
 * digits, a volume to four). Anything looser is left out. Where a 15 minute candle and a 5 minute one inside it both
 * match, the one that fits better stays: its volume is quoted, then its time.
 */
export function quotedCandles(verdict: string | null | undefined, m15: Candle[], m5: Candle[], priceUsd?: number | null): { m15: Candle[]; m5: Candle[] } {
  if (!verdict) return { m15: [], m5: [] }
  const near = (f: Figure, v: number) => f.digits >= 2 && Math.abs(f.value - v) <= f.step / 2 + 1e-12
  const parts = ownWords(verdict)
    .split(/(?<=[.!?;:])\s+|\n/)
    .map((s) => ({ times: new Set(s.match(/(?<!\d)\d\d:\d\d(?!\d)/g) ?? []), figures: figures(s) }))
  const all = parts.flatMap((p) => p.figures)
  const fit = (c: Candle): number | null => {
    const prices = [c.o, c.h, c.l, c.c]
    const here = parts.filter((p) => p.times.has(iso(c.t).slice(11, 16))).flatMap((p) => p.figures)
    const volume = here.some((f) => near(f, c.v)) || all.some((f) => f.plain && f.digits >= 4 && f.value === c.v)
    const timed = here.some((f) => near(f, c.v) || (f.digits >= 3 && prices.some((v) => near(f, v))))
    const exact = all.some((f) => f.plain && f.digits >= 5 && f.value !== priceUsd && prices.includes(f.value))
    return volume || timed || exact ? (volume ? 2 : 0) + (timed ? 1 : 0) : null
  }
  const rate = (list: Candle[]) => list.map((c) => ({ c, fit: fit(c) })).filter((x): x is { c: Candle; fit: number } => x.fit !== null)
  const long = rate(m15)
  const short = rate(m5)
  const inside = (five: Candle, quarter: Candle) => five.t >= quarter.t && five.t < quarter.t + 900
  return {
    m15: long.filter((q) => !short.some((f) => inside(f.c, q.c) && f.fit >= q.fit)).map((x) => x.c),
    m5: short.filter((f) => !long.some((q) => inside(f.c, q.c) && q.fit > f.fit)).map((x) => x.c),
  }
}

/** The snapshot stored with a call, as receipts; null when the call has none. */
export function receipts(json: string | null | undefined, verdict?: string | null): Receipts | null {
  if (!json) return null
  let m: any
  try {
    m = JSON.parse(json)
  } catch {
    return null
  }
  if (!m || typeof m !== "object") return null

  const groups: Receipt[] = []
  const add = (from: Receipt["from"], endpoint: string, rows: ([string, string] | null)[]) => {
    const kept = rows.filter((r): r is [string, string] => r !== null)
    if (kept.length) groups.push({ from, endpoint, rows: kept })
  }
  const row = <T,>(label: string, value: T | null | undefined, say: (v: T) => string): [string, string] | null => (value == null ? null : [label, say(value)])
  const moves = (change: any) => {
    const list = [["1 hour", change?.h1], ["6 hours", change?.h6], ["24 hours", change?.h24]].filter(([, v]) => isNum(v))
    return list.length ? list.map(([label, v]) => `${pct(v as number)} in ${label}`).join(", ") : null
  }
  const readDay = isNum(m.at) ? iso(m.at).slice(0, 10) : null
  const at = (t: number) => (iso(t).slice(0, 10) === readDay ? "" : iso(t).slice(5, 10) + " ") + iso(t).slice(11, 16)
  const k = m.computed ?? {}
  const quoted = quotedCandles(verdict, Array.isArray(m.candles15m) ? m.candles15m : [], Array.isArray(m.candles5m) ? m.candles5m : [], m.price?.usd)
  const candleRows = (list: Candle[]): [string, string][] =>
    list.map((c) => [
      `${at(c.t)} candle${c.unfinished ? ", still open" : ""}`,
      `open ${price(c.o)}, high ${price(c.h)}, low ${price(c.l)}, close ${price(c.c)}, volume ${whole(c.v)}`,
    ])
  const place = [["8", k.rangePos8h], ["24", k.rangePos24h]].filter(([, v]) => isNum(v)).map(([h, v]) => `${Math.round(v * 100)}% of ${h} hours`)
  const candles15: ([string, string] | null)[] = [
    place.length ? ["Place in its range", place.join(", ")] : null,
    ...candleRows(quoted.m15),
  ]
  const big = k.largestCandleMove5m
  const candles5: ([string, string] | null)[] = [isNum(big?.pct) && isNum(big?.t) ? ["Largest 5 minute move", `${pct(big.pct)} at ${at(big.t)}`] : null, ...candleRows(quoted.m5)]
  const hourVolume = (usd: unknown): string | null => {
    const parts = [isNum(usd) ? whole(usd) : null, isNum(k.volumeHourVsDayAvg) ? `${k.volumeHourVsDayAvg}x the day's hourly average` : null].filter(Boolean)
    return parts.length ? parts.join(", ") : null
  }
  const side = (label: string, trades: unknown, wallets: unknown): [string, string] | null =>
    isNum(trades) ? [label, isNum(wallets) ? `${count(trades)} by ${count(wallets)} wallets` : count(trades)] : null
  const p = m.venue?.phoenix
  // A snapshot without `unit` was saved before 2026-12-16, when funding was stored 100 times too high: shown corrected, and said so.
  const oldFunding = p?.funding?.unit !== "percent"
  const hourly = isNum(p?.funding?.hourlyPct) ? Number((oldFunding ? p.funding.hourlyPct / 100 : p.funding.hourlyPct).toFixed(6)) : null
  const funding = hourly == null ? null : `${pct(hourly)} an hour${hourly > 0 ? ", longs pay" : hourly < 0 ? ", shorts pay" : ""}${oldFunding && hourly !== 0 ? " (corrected: the verdict was given this 100 times too high)" : ""}`

  if (m.perpOnly) {
    const symbol = String(m.symbol ?? "")
    const market = m.perpMarket ?? {}
    const coin = m.coin
    if (coin?.id) {
      add("CoinGecko", `/coins/markets?ids=${coin.id}`, [
        row(coin.standInFor ? `Price of ${coin.name ?? coin.id}` : "Price", isNum(coin.priceUsd) ? coin.priceUsd : null, price),
        row("Price change", moves(coin.change), (v) => v),
        row("Volume, 24 hours, all exchanges", coin.volume24hUsd, whole),
        row("Perp price against this one", isNum(p?.basisPct) ? p.basisPct : null, pct),
      ])
    }
    add("Phoenix", `/v1/market/${symbol}/stats/latest`, [
      row("Perp price", isNum(m.price?.usd) ? m.price.usd : null, price),
      row("Open interest", market.openInterestUsd, whole),
      row("Volume, 24 hours", market.volume24hUsd, whole),
      row("Funding", funding, (v) => v),
    ])
    add("Phoenix", `/v1/view/orderbook/${symbol}`, [
      row("Bids within 2%", market.depth2PctUsd?.bids, whole),
      row("Asks within 2%", market.depth2PctUsd?.asks, whole),
    ])
    add("Phoenix", `/v1/candles/${symbol}?timeframe=15m`, [row("Price change", moves(m.price?.change), (v) => v), row("Volume, last hour", hourVolume(m.perpFlow?.volumeLastHourUsd), (v) => v), ...candles15])
    add("Phoenix", `/v1/candles/${symbol}?timeframe=5m`, candles5)
    add("Phoenix", `/v1/candles/${symbol}?timeframe=1d`, [row("Market age, at least", market.ageDays, (v) => `${v} days`)])
  } else {
    const pool = m.pool?.address ? `/networks/solana/pools/${m.pool.address}` : null
    const tr = m.trades ?? {}
    // Snapshots before 2026-12-12 counted the hour from the latest trades, not from the pool's own counts.
    const hour = tr.hour
    const sample = tr.sample && typeof tr.sample === "object" ? tr.sample : !hour && isNum(tr.buyUsd) ? tr : null
    add("CoinGecko", `/networks/solana/tokens/${m.mint}/pools`, [
      row("Price", isNum(m.price?.usd) ? m.price.usd : null, price),
      row("Price change", moves(m.price?.change), (v) => v),
      row("Pool depth", m.pool?.liquidityUsd, whole),
      row("Pool age", m.pool?.ageDays, (v) => `${v} days`),
      row("Volume, 24 hours", m.pool?.volume24hUsd, whole),
      row("Volume, last hour", hourVolume(hour?.volumeUsd), (v) => v),
      side("Buys, last hour", hour?.buys, hour?.buyers),
      side("Sells, last hour", hour?.sells, hour?.sellers),
    ])
    if (pool) {
      add("CoinGecko", `${pool}/ohlcv/minute?aggregate=15`, candles15)
      add("CoinGecko", `${pool}/ohlcv/minute?aggregate=5`, candles5)
      add("CoinGecko", `${pool}/trades`, [
        isNum(sample?.buyUsd) && isNum(sample?.sellUsd)
          ? [isNum(sample.trades) ? `Latest ${count(sample.trades)} trades${isNum(sample.minutes) ? `, ${sample.minutes} minutes` : ""}` : "Latest trades", `${whole(sample.buyUsd)} bought, ${whole(sample.sellUsd)} sold`]
          : null,
      ])
    }
    add("CoinGecko", `/networks/solana/tokens/${m.mint}/info`, [row("Held by the top 10 wallets", m.token?.top10Share, (v) => `${Number(v).toFixed(1)}%`)])
    add("CoinGecko", `/networks/solana/tokens/${SOL}/pools`, [row("SOL's own move", moves(m.context?.solChange), (v) => v)])
    if (p?.listed) {
      add("Phoenix", `/v1/market/${p.symbol}/stats/latest`, [row("Perp price", isNum(p.priceUsd) ? p.priceUsd : null, price), row("Perp funding", funding, (v) => v)])
    }
  }
  if (!groups.length) return null
  return {
    source: !m.perpOnly ? "CoinGecko" : groups.some((g) => g.from === "CoinGecko") ? "CoinGecko and Phoenix" : "Phoenix",
    standIn: m.perpOnly && m.coin?.standInFor ? { coin: String(m.coin.name ?? m.coin.id), for: String(m.coin.standInFor) } : null,
    symbol: typeof m.symbol === "string" ? m.symbol.replace(/^\$/, "") : null,
    pool: typeof m.pool?.name === "string" ? m.pool.name : null,
    busiest: m.pool?.pickedBy === "volume24h",
    readAt: isNum(m.at) ? iso(m.at).slice(0, 16).replace("T", " ") + " UTC" : null,
    groups,
  }
}

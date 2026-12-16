// The receipts on a call's page: node --experimental-strip-types scripts/test-numbers.ts
// The snapshot below is cut from a real one (the jellyjelly call, 2026-12-15): same shape, fewer candles.
import { quotedCandles, receipts } from "../src/lib/numbers.ts"

const T = Date.UTC(2026, 11, 15, 14, 0) / 1000
const candle = (min: number, o: number, h: number, l: number, c: number, v: number) => ({ t: T + min * 60, o, h, l, c, v })
const m15 = [candle(0, 0.0463315, 0.0486251, 0.0461041, 0.0482718, 108249), candle(15, 0.0482718, 0.0503111, 0.0482718, 0.0497785, 138202)]
const m5 = [candle(0, 0.0463315, 0.047936, 0.0461041, 0.0475559, 33284), candle(5, 0.0475559, 0.0482, 0.0474, 0.0481, 40111)]
const snapshot = {
  mint: "FeR8VBqNRSUD5NtXAj2n3j1dAHkZHfyDktKuLXD4pump", symbol: "jellyjelly", at: T + 4418, source: "pro",
  price: { usd: 0.0536207, change: { h1: 10.41, h24: 4.55 } }, candles15m: m15, candles5m: m5, computed: { rangePos8h: 0.93, volumeHourVsDayAvg: 9.88 },
  trades: { hour: { buys: 1541, sells: 1276, buyers: 62, sellers: 86, volumeUsd: 443456 }, sample: { trades: 300, minutes: 13, buyUsd: 27639, sellUsd: 23093 } },
  pool: { address: "3bC2e2RxcfvF9oP22LvbaNsVwoS2T98q6ErCRoayQYdq", name: "jellyjelly / SOL", pickedBy: "volume24h", liquidityUsd: 3619650, ageDays: 228.6, volume24hUsd: 1077166 },
  token: { top10Share: 88.755 }, context: null, venue: { phoenix: { listed: false } },
}
let failed = 0
const check = (name: string, got: unknown, want: unknown) => {
  if (JSON.stringify(got) === JSON.stringify(want)) return
  failed++
  console.log(`FAIL ${name}\n  want ${JSON.stringify(want)}\n  got  ${JSON.stringify(got)}`)
}
const times = (q: { m15: { t: number }[]; m5: { t: number }[] }) => [q.m15.map((c) => (c.t - T) / 60), q.m5.map((c) => (c.t - T) / 60)]
const quoted = (text: string) => times(quotedCandles(text, m15, m5, 0.0536207))

check("a volume quoted exactly picks its candle", quoted("The 15 minute volumes were $108249 and $138202."), [[0, 15], []])
check("a 5 minute volume beats the 15 minute candle around it", quoted("The 14:05 candle traded $40,111 at a low of 0.0474."), [[], [5]])
check("a time alone is not a quote", quoted("I looked at 14:05 and moved on."), [[], []])
check("a rounded price with no time is not a quote", quoted("It went from 0.0463 to 0.0540."), [[], []])
check("the line of numbers added by code quotes no candle", quoted("The numbers at the quick look (2026-12-15 15:13 UTC): price $0.0475559."), [[], []])
check("no verdict, no candles", times(quotedCandles(null, m15, m5)), [[], []])

const full = receipts(JSON.stringify(snapshot), "The volume was $108249.")!
check("credited, timed, pool named", [full.source, full.readAt, full.pool, full.busiest], ["CoinGecko", "2026-12-15 15:13 UTC", "jellyjelly / SOL", true])
check("each endpoint once, none for a figure not stored", full.groups.map((g) => g.endpoint.replace(snapshot.mint, "MINT").replace(snapshot.pool.address, "POOL")), [
  "/networks/solana/tokens/MINT/pools", "/networks/solana/pools/POOL/ohlcv/minute?aggregate=15", "/networks/solana/pools/POOL/trades", "/networks/solana/tokens/MINT/info",
])
check("figures as stored", full.groups[0].rows.slice(0, 4), [["Price", "$0.0536207"], ["Price change", "+10.41% in 1 hour, +4.55% in 24 hours"], ["Pool depth", "$3,619,650"], ["Pool age", "228.6 days"]])

const perp = receipts(JSON.stringify({ perpOnly: true, symbol: "GOLD", at: T, price: { usd: 3708.9 }, pool: null, perpMarket: { openInterestUsd: 52859 }, venue: { phoenix: { listed: true, funding: { hourlyPct: 0.0631 } } } }))!
check("a perp alone is never credited to CoinGecko", [perp.source, perp.groups.every((g) => g.from === "Phoenix")], ["Phoenix", true])
const alone = (coin: unknown, basisPct: number | null) => receipts(JSON.stringify({ perpOnly: true, symbol: "X", at: T, coin, price: { usd: 3681.3 }, pool: null, perpMarket: { openInterestUsd: 52859 }, venue: { phoenix: { listed: true, basisPct } } }))!
const gold = alone({ id: "tether-gold", name: "Tether Gold", standInFor: "gold", priceUsd: 3663.3, change: { h1: -0.08, h24: -0.46 }, volume24hUsd: 144012804 }, 0.49)
check("a perp with a coin is credited to both", gold.source, "CoinGecko and Phoenix")
check("the gold token is named as a stand-in", [gold.standIn, gold.groups[0].endpoint, gold.groups[0].rows[0]], [{ coin: "Tether Gold", for: "gold" }, "/coins/markets?ids=tether-gold", ["Price of Tether Gold", "$3,663.3"]])
check("the perp's own price stays under Phoenix", [gold.groups[1].from, gold.groups[1].rows[0]], ["Phoenix", ["Perp price", "$3,681.3"]])
check("no coin, Phoenix only", [alone(null, null).source, alone(null, null).standIn], ["Phoenix", null])
const fundingRow = (funding: unknown) => receipts(JSON.stringify({ perpOnly: true, symbol: "X", at: T, price: { usd: 1 }, pool: null, perpMarket: {}, venue: { phoenix: { listed: true, funding } } }))!.groups[0].rows.find(([l]) => l === "Funding")?.[1]
check("a new snapshot's funding is shown as stored", fundingRow({ hourlyPct: 0.00125, unit: "percent" }), "+0.00125% an hour, longs pay")
check("an old snapshot's funding is corrected and says so", fundingRow({ hourlyPct: 0.1193 }), "+0.001193% an hour, longs pay (corrected: the verdict was given this 100 times too high)")
check("no snapshot, broken snapshot, empty snapshot", [receipts(null), receipts("{"), receipts("{}")], [null, null, null])

console.log(failed ? `${failed} failed` : "ok, 17 checks")
if (failed) process.exit(1)

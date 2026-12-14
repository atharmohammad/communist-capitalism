// Checks the buyer counts and the unfinished candle mark. Run:
//   node --experimental-strip-types --import ./scripts/ts-resolve.mjs scripts/test-market.ts
import { candles, tradeFlow } from "../functions/lib/market.ts"

let failed = 0
const check = (name: string, ok: boolean, got?: unknown) => {
  if (!ok) failed += 1
  console.log((ok ? "ok   " : "FAIL ") + name + (ok ? "" : " got " + JSON.stringify(got)))
}

const now = Date.parse("2026-12-11T14:20:00Z")
// A busy pool: 300 trades inside 16 minutes, from 10 buying wallets; the hour had 22 buyers.
const list = Array.from({ length: 300 }, (_, i) => ({
  attributes: {
    block_timestamp: new Date(now - Math.floor((i * 16 * 60_000) / 300)).toISOString(),
    kind: i % 2 ? "sell" : "buy",
    tx_from_address: "w" + (i % 10),
    volume_in_usd: String(i === 7 ? 900 : 10),
  },
}))
const pool = { transactions: { h1: { buys: 482, sells: 463, buyers: 22, sellers: 17, unique_traders: 29 }, h24: { buys: 12444, sells: 13270, buyers: 107, sellers: 115, unique_traders: 167 } }, volume_usd: { h1: "23323.6", h24: "947060.06" } }
const flow = tradeFlow(pool, list, now)!
check("the hour's buyers are the pool's full count", flow.hour?.buyers === 22 && flow.distinctBuyers === 22, flow.hour)
check("the hour's buys and sells are the full counts", flow.buys === 482 && flow.sells === 463, flow)
check("the day is there", flow.day?.buyers === 107 && flow.day?.sellers === 115 && flow.day?.volumeUsd === 947060, flow.day)
check("the sample says how many minutes it covers", flow.sample.minutes === 16 && flow.sample.wholeHour === false && flow.sample.trades === 300, flow.sample)
check("the sample keeps the largest trade", flow.sample.largest[0].usd === 900 && flow.sample.largest.length === 5, flow.sample.largest)
check("the note says the sample is not the buyer count", /16 minutes, less than the hour/.test(flow.note), flow.note)

// A quiet pool: 40 trades over three hours. The sample is the whole hour.
const quiet = Array.from({ length: 40 }, (_, i) => ({ attributes: { block_timestamp: new Date(now - i * 270_000).toISOString(), kind: "buy", tx_from_address: "q" + i, volume_in_usd: "5" } }))
const q = tradeFlow(pool, quiet, now)!
check("a quiet pool's sample covers the whole hour", q.sample.wholeHour === true && q.sample.minutes === 60 && q.sample.trades === 14, q.sample)
check("no trades read still gives the full counts", tradeFlow(pool, [], now)?.hour?.buyers === 22 && tradeFlow(pool, [], now)?.sample === null)
check("nothing at all is null", tradeFlow({}, [], now) === null)

// Candles: newest first from the source. At 14:22:30 the 14:20 candle is half built.
const at = Math.floor(Date.parse("2026-12-11T14:22:30Z") / 1000)
const t0 = Math.floor(Date.parse("2026-12-11T14:20:00Z") / 1000)
const raw = { data: { attributes: { ohlcv_list: [[t0, 1, 1.1, 0.9, 1.05, 500], [t0 - 300, 1, 1.2, 0.9, 1, 1000], [t0 - 600, 1, 1.2, 0.9, 1, 1100]] } } }
const cs = candles(raw, 24, 300, at)
check("the newest candle is marked unfinished with its seconds", cs[2].unfinished === true && cs[2].secondsIn === 150, cs[2])
check("finished candles carry no mark", cs[0].unfinished === undefined && cs[1].unfinished === undefined, cs)
check("a candle that just ended is finished", candles(raw, 24, 300, t0 + 300)[2].unfinished === undefined)

// The pool a token is read from: the busiest by 24 hour volume, not the one holding the most.
{
  const { busiestPool } = await import("../functions/lib/market.ts")
  const thin = { attributes: { address: "thin", reserve_in_usd: "9000000", volume_usd: { h24: "12000" } } }
  const main = { attributes: { address: "main", reserve_in_usd: "4000000", volume_usd: { h24: "88000000" } } }
  check("the busiest pool by 24h volume is used, not the largest", busiestPool([thin, main])?.attributes.address === "main")
  check("equal volume: the pool holding more", busiestPool([{ attributes: { address: "a", reserve_in_usd: "1", volume_usd: { h24: "5" } } }, { attributes: { address: "b", reserve_in_usd: "2", volume_usd: { h24: "5" } } }])?.attributes.address === "b")
  check("no pools: none", busiestPool([]) === null)
}
console.log(failed ? `${failed} failed` : "all passed")
process.exit(failed ? 1 : 0)

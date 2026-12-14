// Runs the quick judge on real calls (fresh snapshots saved as <dir>/<TOKEN>.json) and on five made-up calls,
// through judgeTest on a test-chain preview. It writes nothing anywhere: no post, no trade, no stored verdict.
// Usage: node scripts/judge-compare.mjs <preview app id> <dir with snapshots>
import { execFileSync } from "node:child_process"
import { readFileSync, writeFileSync } from "node:fs"

const [app, dir] = process.argv.slice(2)
const snap = (t) => JSON.parse(readFileSync(`${dir}/${t}.json`, "utf8"))
const now = Math.floor(Date.now() / 1000)

// A made-up market: 15 minute candles walked from a list of closes, and the counts the story needs.
function made(symbol, o) {
  const candles15m = o.closes.map((c, i) => {
    const prev = i ? o.closes[i - 1] : c
    return { t: now - (o.closes.length - i) * 900, o: prev, h: Math.max(prev, c) * 1.002, l: Math.min(prev, c) * 0.998, c, v: Math.round(o.vols[i]) }
  })
  const last = o.closes.at(-1)
  return {
    mint: "made-up", symbol, name: o.name, at: now, price: { usd: last, change: o.change },
    candles5m: [], candles15m,
    computed: { rangePos8h: o.range8, rangePos24h: o.range24, volumeHourVsDayAvg: o.volX },
    trades: { hour: o.hour, day: o.day, sample: o.sample, note: "hour and day are the pool's full counts." },
    pool: { name: `${symbol} / SOL`, pickedBy: "volume24h", liquidityUsd: o.liq, ageDays: o.age, volume24hUsd: o.day.volumeUsd },
    token: null, context: { solChange: { h1: 0.1, h24: -0.4 } },
    venue: { phoenix: o.perp ?? { listed: false } },
    hardRules: { pass: true, maxSizeUsd: 10.03, long: { venue: o.perp ? "phoenix" : "spot" } }, missing: ["candles5m"],
  }
}

const cases = [
  { id: "r1", label: "BIRB long (taken, lost)", token: "BIRB", direction: "long", text: "@shillmebot long BIRB\n\nThesis: last hour volume is about 12x the 24h hourly average and price is only +1%, so it has not run yet.\nTime frame: 24h.\nWrong if: it loses the 6h low.", market: snap("BIRB") },
  { id: "r2", label: "SOL long, 'looks strong' (I passed)", token: "SOL", direction: "long", text: "@trycommunist sol looks strong, go long", market: snap("SOL") },
  { id: "r3", label: "JUP long, 'broke its day high' (taken, lost)", token: "JUP", direction: "long", text: "@trycommunist go long on this", thesis: { author: "someone", text: "jup just broke its day high" }, market: snap("JUP") },
  { id: "r4", label: "SOL long, 'it's cooking' (I passed)", token: "SOL", direction: "long", text: "@trycommunist long $SOL, it's cooking", market: snap("SOL") },
  { id: "r5", label: "ETCHY long (taken, won)", token: "ETCHY", direction: "long", text: "@trycommunist long ETCHY, up 60% today and buyers still beat sellers 2 to 1", market: snap("ETCHY") },
  { id: "r6", label: "SOL short, funding and sellers (quick judge passed)", token: "SOL", direction: "short", text: "@trycommunist short $SOL, longs are paying 1% every 8 hours to hold a flat chart and sellers outnumber buyers almost 2 to 1", market: snap("SOL") },
  { id: "m1", label: "made-up: live breakout, claims true", token: "WOOF", direction: "long", text: "@trycommunist long $WOOF. broke the day high an hour ago on 4x volume, buyers 3 to 1. wrong if it loses 0.042",
    market: made("WOOF", { name: "Woof", closes: [0.0392, 0.0395, 0.0393, 0.0398, 0.0401, 0.0399, 0.0404, 0.0409, 0.0421, 0.0433, 0.0441, 0.0452, 0.0449, 0.0458, 0.0463, 0.0468], vols: [9e3, 8e3, 7e3, 11e3, 12e3, 9e3, 14e3, 22e3, 61e3, 74e3, 58e3, 66e3, 49e3, 57e3, 63e3, 52e3], change: { m5: 0.6, m15: 1.1, h1: 6.1, h6: 14.2, h24: 22.4 }, range8: 0.97, range24: 0.96, volX: 4.1, hour: { buys: 1480, sells: 520, buyers: 620, sellers: 210, traders: 790, volumeUsd: 238000 }, day: { buys: 9100, sells: 6200, buyers: 3900, sellers: 2500, traders: 5800, volumeUsd: 1390000 }, sample: { trades: 300, minutes: 9, buys: 214, sells: 86, buyUsd: 88200, sellUsd: 41100 }, liq: 910000, age: 121 }) },
  { id: "m2", label: "made-up: falling knife, no argument", token: "MOONR", direction: "long", text: "@trycommunist long $MOONR it's going to moon trust me",
    market: made("MOONR", { name: "Moonr", closes: [0.91, 0.9, 0.9, 0.89, 0.88, 0.88, 0.87, 0.86, 0.85, 0.85, 0.84, 0.83, 0.82, 0.81, 0.8, 0.79], vols: [6e3, 5e3, 5e3, 4e3, 5e3, 4e3, 3e3, 4e3, 3e3, 3e3, 2e3, 3e3, 2e3, 2e3, 2e3, 2e3], change: { m5: -0.4, m15: -1.3, h1: -4.1, h6: -11.2, h24: -18.3 }, range8: 0.03, range24: 0.02, volX: 0.41, hour: { buys: 60, sells: 131, buyers: 41, sellers: 88, traders: 120, volumeUsd: 8100 }, day: { buys: 2900, sells: 4700, buyers: 1300, sellers: 2100, traders: 3100, volumeUsd: 474000 }, sample: { trades: 191, minutes: 60, wholeHour: true, buys: 60, sells: 131, buyUsd: 2400, sellUsd: 5700 }, liq: 260000, age: 64 }) },
  { id: "m3", label: "made-up: good-sounding claim the numbers contradict", token: "FIBB", direction: "long", text: "@trycommunist long $FIBB. volume is 10x the daily average right now and it just reclaimed the day high. 24h, wrong below the 6h low",
    market: made("FIBB", { name: "Fibb", closes: [2.01, 2.02, 2.0, 2.01, 2.0, 1.99, 2.0, 2.01, 2.0, 2.0, 1.99, 2.0, 2.01, 2.0, 2.0, 2.0], vols: [12e3, 11e3, 10e3, 12e3, 9e3, 10e3, 9e3, 11e3, 8e3, 9e3, 8e3, 9e3, 8e3, 7e3, 8e3, 8e3], change: { m5: 0, m15: -0.1, h1: 0.1, h6: -0.4, h24: 0.3 }, range8: 0.44, range24: 0.41, volX: 0.8, hour: { buys: 210, sells: 224, buyers: 118, sellers: 126, traders: 230, volumeUsd: 31000 }, day: { buys: 5200, sells: 5300, buyers: 2400, sellers: 2500, traders: 4300, volumeUsd: 930000 }, sample: { trades: 300, minutes: 41, buys: 148, sells: 152, buyUsd: 10900, sellUsd: 11300 }, liq: 1400000, age: 310 }) },
  { id: "m4", label: "made-up: live breakdown, short on a perp", token: "DROOP", direction: "short", text: "@trycommunist short $DROOP. lost the day low on 3x volume, sellers 2 to 1, and longs still pay funding. wrong if it reclaims 1.18",
    market: made("DROOP", { name: "Droop", closes: [1.24, 1.24, 1.23, 1.23, 1.22, 1.22, 1.21, 1.2, 1.19, 1.18, 1.17, 1.165, 1.16, 1.15, 1.145, 1.14], vols: [20e3, 18e3, 22e3, 19e3, 24e3, 21e3, 30e3, 44e3, 71e3, 88e3, 79e3, 83e3, 76e3, 90e3, 85e3, 81e3], change: { m5: -0.5, m15: -0.9, h1: -3.2, h6: -6.1, h24: -7.4 }, range8: 0.03, range24: 0.02, volX: 3.2, hour: { buys: 610, sells: 1390, buyers: 430, sellers: 900, traders: 1250, volumeUsd: 332000 }, day: { buys: 9800, sells: 12900, buyers: 5100, sellers: 6600, traders: 10400, volumeUsd: 2490000 }, sample: { trades: 300, minutes: 8, buys: 92, sells: 208, buyUsd: 38800, sellUsd: 91400 }, liq: 3100000, age: 402, perp: { listed: true, symbol: "DROOP", funding: { hourlyPct: 0.05, eightHourPct: 0.4, note: "positive: longs pay shorts" } } }) },
  { id: "m5", label: "made-up: yesterday's run, now cooling", token: "LATE", direction: "long", text: "@trycommunist long $LATE, up 40% and holding, next leg soon",
    market: made("LATE", { name: "Late", closes: [0.153, 0.152, 0.151, 0.152, 0.15, 0.149, 0.15, 0.148, 0.147, 0.148, 0.146, 0.145, 0.146, 0.144, 0.144, 0.143], vols: [14e3, 12e3, 11e3, 10e3, 9e3, 9e3, 8e3, 8e3, 7e3, 7e3, 6e3, 6e3, 6e3, 5e3, 5e3, 5e3], change: { m5: -0.2, m15: -0.7, h1: -2.1, h6: -6.3, h24: 41.2 }, range8: 0.12, range24: 0.62, volX: 0.7, hour: { buys: 170, sells: 181, buyers: 96, sellers: 104, traders: 190, volumeUsd: 21000 }, day: { buys: 8800, sells: 7100, buyers: 4100, sellers: 3200, traders: 6500, volumeUsd: 720000 }, sample: { trades: 300, minutes: 52, buys: 143, sells: 157, buyUsd: 8300, sellUsd: 9900 }, liq: 380000, age: 45 }) },
]

for (const c of cases) {
  const { label, ...input } = c
  const file = `${dir}/in-${c.id}.json`
  writeFileSync(file, JSON.stringify({ ...input, caller: { calls: 0, wins: 0, losses: 0 }, fundUsd: 10.03, cashUsd: 10.03 }))
  let out
  try {
    out = execFileSync("openapps", ["functions", "invoke", "judgeTest", "--app-id", app, "--data", readFileSync(file, "utf8")], { encoding: "utf8", maxBuffer: 1 << 24 })
  } catch (error) {
    out = String(error?.stderr || error?.message || error)
  }
  let r
  try { r = JSON.parse(out); r = r.result ?? r } catch { r = { raw: out.slice(0, 300) } }
  console.log(`== ${c.id} ${label}\n   quick judge: ${r.take === true ? "YES" : r.take === false ? "NO" : "FAILED"}${r.failed ? " " + r.failed : ""}${r.raw ? " " + r.raw : ""}\n   reply: ${r.reply ?? ""}\n   reasons: ${r.reasons ?? ""}`)
}

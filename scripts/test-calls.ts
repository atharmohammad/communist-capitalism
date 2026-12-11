// Checks the word reader: the fallback used when the AI cannot be asked (scripts/test-read.ts checks the reader itself). Run: node --experimental-strip-types scripts/test-calls.ts
import { parseCall } from "../functions/lib/calls.ts"
const M = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263"
const cases: [string, string | null, boolean?][] = [
  [`not a short, go long ${M}`, "long"],
  [`long ${M}, volume is picking up`, "long"],
  [`short ${M}, volume is dying`, "short"],
  [`long ${M}`, "long"], [`short ${M}`, "short"], [`buy ${M}`, "long"], [`sell ${M}`, "short"],
  [`don't buy this, short ${M}`, "short"],
  [`Don’t short ${M}, long it`, "long"],
  [`long instead of short ${M}`, "long"],
  [`rather long than short ${M}`, "long"],
  [`never selling. buy ${M}`, "long"],
  [`long or short ${M}?`, null, true],
  [`not a short ${M}`, null, true],
  [`short squeeze coming, long ${M}`, "long"],
  [`long term hold, buy ${M}`, "long"],
  [`as long as it holds, short ${M}`, "short"],
  [`shorting ${M} here`, "short"],
  [`short sellers trapped, long ${M}`, "long"],
  [`${M} looks good`, null, false],
  [`@bot LONG $BONK ${M} https://x.com/long/short`, "long"],
  [`I would not go long here. short ${M}`, "short"],
  [`no longer bearish, buy ${M}`, "long"],
]
let bad = 0
for (const [text, want, mixed] of cases) {
  const p = parseCall(text)
  const ok = p.direction === want && (mixed === undefined || p.mixed === mixed) && p.mint === M
  if (!ok) bad++
  console.log(ok ? "ok  " : "FAIL", JSON.stringify(text.replace(M, "<mint>")), "->", p.direction, p.mixed)
}
console.log(bad ? `${bad} FAILED` : "all pass")
if (bad) process.exit(1)

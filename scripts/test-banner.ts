// Checks the film banner: only figures off the record. Run: node --experimental-strip-types --import ./scripts/ts-resolve.mjs scripts/test-banner.ts
import { bannerFor } from "../src/lib/banner.ts"

let bad = 0
const check = (name: string, got: { line: string; figure: string }, line: string, figure: string) => {
  const ok = got.line === line && got.figure === figure
  if (!ok) bad++
  console.log(ok ? "ok  " : "FAIL", name, JSON.stringify(got))
}
const trade = (o: any) => ({ id: "t", entryPrice: 1, sizeUsd: 10, direction: "long", openedAt: 1, ...o }) as any
check("not loaded: the goal", bannerFor(undefined), "THE GOAL", "$100,000")
check("open and up 9.1%", bannerFor([trade({ status: "open", lastPrice: 1.091 })]), "OUR TRADE IS UP", "+9.1%")
check("open and down", bannerFor([trade({ status: "open", lastPrice: 0.95 })]), "OUR TRADE IS DOWN", "-5.0%")
check("just opened", bannerFor([trade({ status: "open" })]), "OUR TRADE IS FLAT", "0.0%")
check("a 2x short, price down 5%", bannerFor([trade({ status: "open", direction: "short", leverage: 2, lastPrice: 0.95 })]), "OUR TRADE IS UP", "+10.0%")
check("the newest of two open", bannerFor([trade({ status: "open", lastPrice: 2 }), trade({ status: "open", openedAt: 2, lastPrice: 1.02 })]), "OUR TRADE IS UP", "+2.0%")
check("none open: the best win", bannerFor([trade({ status: "closed", pnlUsd: 1, gainPct: 8.6 }), trade({ status: "closed", pnlUsd: 2, gainPct: 12.3 }), trade({ status: "closed", pnlUsd: -1, gainPct: -9 })]), "OUR BEST WIN", "+12.3%")
check("only losses: the goal", bannerFor([trade({ status: "closed", pnlUsd: -1, gainPct: -9 })]), "THE GOAL", "$100,000")
console.log(bad ? `${bad} failed` : "all passed")
process.exit(bad ? 1 : 0)

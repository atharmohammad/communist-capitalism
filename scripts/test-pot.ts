// Checks the pot's sums: money the creator puts in raises "started with" and is never a gain or a win.
// Run: node --experimental-strip-types --import ./scripts/ts-resolve.mjs scripts/test-pot.ts
import { afterDeposit, inTrades, potNow, potStart } from "../src/lib/pot.ts"

let bad = 0
const near = (a: number | null, b: number) => a != null && Math.abs(a - b) < 1e-6
const check = (name: string, ok: boolean, detail?: unknown) => {
  if (!ok) bad++
  console.log(ok ? "ok  " : "FAIL", name, detail === undefined ? "" : JSON.stringify(detail))
}
const trade = (o: any) => ({ id: "t", callId: "c", handle: "h", token: "T", mint: "m", direction: "long", venue: "spot", stop: 0, target: 0, deadline: 0, openedAt: 0, ...o })

// The live record on 2026-12-12: $10 put in, one loss of $0.099369, nothing open.
const live = { fundUsd: 9.900631, cashUsd: 9.900631, realisedUsd: -0.099369, wins: 0, losses: 1, score: 0 }
check("today: started with $10.00", near(potStart(live, []), 10), potStart(live, []))
check("today: the pot holds $9.900631", near(potNow(live, []), 9.900631))

// The creator tops the fund up with $90.
const topped = afterDeposit(live, 90)
check("after a $90 deposit: started with $100.00", near(potStart(topped, []), 100), potStart(topped, []))
check("after a $90 deposit: the pot holds $99.900631", near(potNow(topped, []), 99.900631))
check("the change since the start is still the one loss", near(potNow(topped, [])! - potStart(topped, [])!, -0.099369))
check("a deposit is not a win, a loss, a score or a result", topped.wins === live.wins && topped.losses === live.losses && topped.score === live.score && topped.realisedUsd === live.realisedUsd)

// A deposit while a trade is open and up 10%: the start rises by the deposit only.
const open = [trade({ sizeUsd: 20, entryPrice: 1, lastPrice: 1.1, status: "open" })]
const mid = { fundUsd: 82, cashUsd: 60, realisedUsd: 0 }
check("open trade up $2: started with $80", near(potStart(mid, open), 80), potStart(mid, open))
check("open trade up $2: the pot holds $82", near(potNow(mid, open), 82))
const mid2 = afterDeposit(mid, 50)
check("then $50 in: started with $130, still up $2", near(potStart(mid2, open), 130) && near(potNow(mid2, open)! - potStart(mid2, open)!, 2))

// The header showed the cash alone while the list of trades was still loading.
check("trades not loaded: the recorded total, never the cash alone", near(potNow(mid, undefined), 82) && potStart(mid, undefined) === null)
check("trades loaded, none open: the cash", near(potNow(mid, []), 60))
const landing = inTrades([trade({ sizeUsd: 20, entryPrice: 1, exitPrice: 1.1, status: "closing" }), trade({ sizeUsd: 9, entryPrice: 1, exitPrice: 2, status: "closed", pnlUsd: 9 })])
check("sold, result not written yet: still counted, a closed one is not", landing?.length === 1 && near(potNow(mid, landing), 82), potNow(mid, landing))

// A win, by contrast, moves the pot and not the start.
const won = { ...topped, cashUsd: topped.cashUsd! + 5, fundUsd: topped.fundUsd! + 5, realisedUsd: topped.realisedUsd! + 5, wins: 1 }
check("a $5 win: started with stays $100, the pot is up", near(potStart(won, []), 100) && near(potNow(won, []), 104.900631))
console.log(bad ? `${bad} failed` : "all passed")
process.exit(bad ? 1 : 0)

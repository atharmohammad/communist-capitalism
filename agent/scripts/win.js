// Data script: record a winning trade's score on chain. Run it once per win, after the close.
// A loss has no record: it adds nothing and takes nothing away.
// readPaths: ["pot/official", "wins/<tradeId>", "fundbuys/<tradeId>", "trades/<tradeId>", "shares/<wallet>"].
// Fill every CAPS value; amounts in micro-USDC.
// Spot: run it while the sale's USDC is still in the fund account (the rule checks it), then return the money.
// Perp: run it after the position is closed and the collateral is back in the treasury. The wallet and the stake are
// read from the open record written on chain when the perp opened (perp-open.js); the rule refuses any other, and
// refuses more back than the treasury holds. What came back is copied exactly from the close's receipt.
// readPaths for a perp: add "perpopens/<tradeId>".
const tradeId = "TRADE_ID"
const VENUE = "spot" // or "perp"
const back = 0 // what came back, in micro-USDC
assert(get("pot/official") !== null, "open_the_pot_first") // share-open.js STEP "pot"
assert(get("wins/" + tradeId) === null, "already_recorded")
let wallet
let stake
if (VENUE === "spot") {
  const buy = get("fundbuys/" + tradeId)
  assert(buy !== null, "no_buy_record")
  wallet = buy.wallet // never typed: the rule refuses any other
  stake = buy.usdcIn
} else {
  const opened = get("perpopens/" + tradeId)
  assert(opened !== null, "no_perp_open_record")
  wallet = opened.wallet // never typed: the rule refuses any other
  stake = opened.marginUsdc
}
assert(stake > 0 && back > stake, "not_a_win")
assert(get("shares/" + wallet) !== null, "open_the_share_first") // share-open.js STEP "share"
// Hundredths of a percent, rounded down: +5.3% is 530.
const points = Math.floor(((back - stake) * 10000) / stake)
assert(points > 0, "gain_too_small_to_score")
set("wins/" + tradeId, { wallet, venue: VENUE, stakeUsdc: stake, backUsdc: back, points })

// Data script: record a winning trade's score on chain. Run it once per win, after the close.
// A loss has no record: it adds nothing and takes nothing away.
// readPaths: ["pot/official", "wins/<tradeId>", "fundbuys/<tradeId>", "trades/<tradeId>", "shares/<handle>"].
// Fill every CAPS value; amounts in micro-USDC.
// Spot: run it while the sale's USDC is still in the fund account (the rule checks it), then return the money.
// Perp: run it after the position is closed and the collateral is back in the treasury. The handle and the stake are
// read from the open record written on chain when the perp opened (perp-open.js); the rule refuses any other, and
// refuses more back than the treasury holds. What came back is copied exactly from the close's receipt.
// readPaths for a perp: add "perpopens/<tradeId>".
const tradeId = "TRADE_ID"
const VENUE = "spot" // or "perp"
const back = 0 // what came back, in micro-USDC
assert(get("pot/official") !== null, "open_the_pot_first") // share-open.js STEP "pot"
assert(get("wins/" + tradeId) === null, "already_recorded")
let handle
let stake
if (VENUE === "spot") {
  const buy = get("fundbuys/" + tradeId)
  assert(buy !== null, "no_buy_record")
  handle = buy.handle // never typed: the rule refuses any other
  stake = buy.usdcIn
} else {
  const opened = get("perpopens/" + tradeId)
  assert(opened !== null, "no_perp_open_record")
  handle = opened.handle // never typed: the rule refuses any other
  stake = opened.marginUsdc
}
assert(stake > 0 && back > stake, "not_a_win")
assert(typeof handle === "string" && handle.length > 0, "no_handle_on_the_open_record")
assert(get("shares/" + handle) !== null, "open_the_share_first") // share-open.js STEP "share"
// Hundredths of a percent, rounded down: +5.3% is 530.
const points = Math.floor(((back - stake) * 10000) / stake)
assert(points > 0, "gain_too_small_to_score")
set("wins/" + tradeId, { handle, venue: VENUE, stakeUsdc: stake, backUsdc: back, points })

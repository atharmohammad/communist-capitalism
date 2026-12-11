// Data script: record a winning trade's score on chain. Run it once per win, after the close.
// A loss has no record: it adds nothing and takes nothing away.
// readPaths: ["pot/official", "wins/<tradeId>", "fundbuys/<tradeId>", "trades/<tradeId>", "shares/<wallet>"].
// Fill every CAPS value; amounts in micro-USDC.
// Spot: run it while the sale's USDC is still in the fund account (the rule checks it), then return the money.
// Perp: run it after the position is closed. The chain cannot read the treasury, so stake and back are yours to copy
// exactly from the perp action's receipt: the margin put up and what came back.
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
  const trade = get("trades/" + tradeId)
  assert(trade !== null && trade.venue === "phoenix" && typeof trade.wallet === "string", "no_perp_trade")
  wallet = trade.wallet
  stake = 0 // PERP_MARGIN in micro-USDC
}
assert(stake > 0 && back > stake, "not_a_win")
assert(get("shares/" + wallet) !== null, "open_the_share_first") // share-open.js STEP "share"
// Hundredths of a percent, rounded down: +5.3% is 530.
const points = Math.floor(((back - stake) * 10000) / stake)
assert(points > 0, "gain_too_small_to_score")
set("wins/" + tradeId, { wallet, venue: VENUE, stakeUsdc: stake, backUsdc: back, points })

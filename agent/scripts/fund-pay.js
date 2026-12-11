// Data script: after a sale, send the fund's USDC out. Only two ways exist (the rules allow nothing else):
// the caller's share of realised profit through a close record, and everything left back to the treasury.
// Run it three times, STEP "close", then "caller" (profit only), then "treasury", each after the last landed on chain.
// readPaths: ["fundbuys/<tradeId>", "closes/<tradeId>", "fundpays/<tradeId>"]. Fill every CAPS value; amounts in micro-USDC.
// The wallet and the stake are read from the trade's buy record on chain, never typed: the rule refuses a close
// record that differs from it.
const STEP = "close"
const tradeId = "TRADE_ID"
const TREASURY = "TREASURY_ADDRESS" // constants.TREASURY in policy.json; the rule refuses any other address
const SHARE_BPS = 0 // constants.CALLER_SHARE_BPS in policy.json
assert(SHARE_BPS >= 2000 && SHARE_BPS <= 10000, "set_share_bps")
const buy = get("fundbuys/" + tradeId)
assert(buy !== null, "no_buy_record")
const stake = buy.usdcIn // what the trade put in
const proceeds = 0 // the fund's USDC after the sale
const payout = proceeds > stake ? Math.floor(((proceeds - stake) * SHARE_BPS) / 10000) : 0
if (STEP === "close") {
  assert(get("closes/" + tradeId) === null, "already_closed")
  set("closes/" + tradeId, { wallet: buy.wallet, stakeUsdc: stake, proceedsUsdc: proceeds, payoutUsdc: payout, paidUsdc: 0 })
}
if (STEP === "caller") set("callerpays/" + tradeId, { usdc: payout, why: "caller share of realised profit" })
if (STEP === "treasury") {
  assert(get("fundpays/" + tradeId) === null, "already_returned")
  set("fundpays/" + tradeId, { to: TREASURY, usdc: proceeds - payout, why: "back to treasury", tradeId })
}

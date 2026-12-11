// Data script: after a sale, send the fund's USDC out. Only two ways exist (the rules allow nothing else):
// the caller's share of realised profit through a close record, and everything left back to the treasury.
// Run it three times, STEP "close", then "caller" (profit only), then "treasury", each after the last landed on chain.
// readPaths: ["closes/<tradeId>", "fundpays/<tradeId>"]. Fill every CAPS value; amounts in micro-USDC.
const STEP = "close"
const tradeId = "TRADE_ID"
const TREASURY = "2ZhD3pjhvKhe4do8Cvn7T7CgduKMn8zCPKUZCuKVD1zi"
const stake = 0 // what the trade put in
const proceeds = 0 // the fund's USDC after the sale
const payout = proceeds > stake ? Math.floor(((proceeds - stake) * 5000) / 10000) : 0
if (STEP === "close") {
  assert(get("closes/" + tradeId) === null, "already_closed")
  set("closes/" + tradeId, { wallet: "CALLER_WALLET", stakeUsdc: stake, proceedsUsdc: proceeds, payoutUsdc: payout, paidUsdc: 0 })
}
if (STEP === "caller") set("callerpays/" + tradeId, { usdc: payout, why: "caller share of realised profit" })
if (STEP === "treasury") set("fundpays/" + tradeId, { to: TREASURY, usdc: proceeds - payout, why: "back to treasury", tradeId })

// Data script: after a sale, send everything in the fund account back to the treasury. Nothing is paid to a caller:
// the rules allow no payment to a caller before the goal. A win's score is written first (win.js), because its rule
// checks what came back against this balance.
// readPaths: ["fundpays/<tradeId>"]. Fill every CAPS value; amounts in micro-USDC.
const tradeId = "TRADE_ID"
const TREASURY = "2ZhD3pjhvKhe4do8Cvn7T7CgduKMn8zCPKUZCuKVD1zi" // constants.TREASURY in policy.json; the rule refuses any other address
const usdc = 0 // everything the fund account holds in USDC, read from the chain just before
assert(usdc > 0, "nothing_to_return")
assert(get("fundpays/" + tradeId) === null, "already_returned")
set("fundpays/" + tradeId, { to: TREASURY, usdc, why: "back to treasury", tradeId })

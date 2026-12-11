// Data script: send USDC out of the app's fund account, to the caller's linked wallet (share of realised profit)
// or back to the treasury. readPaths: ["fundpays/<id>"].
const id = "PAY_ID"
assert(get("fundpays/" + id) === null, "already_paid")
set("fundpays/" + id, { to: "ADDRESS", usdc: 0, why: "caller share | back to treasury", tradeId: "TRADE_ID" })

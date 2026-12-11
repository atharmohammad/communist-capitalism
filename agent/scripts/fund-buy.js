// Data script: buy a token from the app's fund account. Fill in the four values. readPaths: ["fundbuys/<tradeId>"].
const tradeId = "TRADE_ID"
assert(get("fundbuys/" + tradeId) === null, "already_bought")
set("fundbuys/" + tradeId, { mint: "MINT", usdcIn: 0, slippageBps: 100, tradeId })

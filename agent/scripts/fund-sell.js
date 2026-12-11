// Data script: sell a token from the app's fund account back into USDC. readPaths: ["fundsells/<tradeId>"].
const tradeId = "TRADE_ID"
assert(get("fundsells/" + tradeId) === null, "already_sold")
set("fundsells/" + tradeId, { mint: "MINT", amountIn: 0, slippageBps: 100, tradeId })

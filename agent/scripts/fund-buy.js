// Data script: buy a token from the app's fund account. Fill in the CAPS values.
// readPaths: ["fundbuys/<tradeId>", "calls/<callId>"].
// The buy record stays on chain and carries the wallet the caller connected. The script reads that wallet from the
// call's own record (the tag reader saved it there), so nobody types it. The rules then hold every later step to it:
// the trade record is refused unless its wallet and stake match this record, and so is the close record.
const tradeId = "TRADE_ID"
const call = get("calls/CALL_ID")
assert(call !== null && typeof call.wallet === "string" && call.wallet.length > 30, "caller_has_no_wallet")
assert(get("fundbuys/" + tradeId) === null, "already_bought")
set("fundbuys/" + tradeId, { mint: "MINT", usdcIn: 0, slippageBps: 100, tradeId, wallet: call.wallet })

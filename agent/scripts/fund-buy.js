// Data script: buy a token from the app's fund account. Fill in the CAPS values.
// readPaths: ["fundbuys/<tradeId>", "calls/<callId>"].
// The buy record stays on chain and carries the X handle of the caller. The script reads it from the call's own
// record (the tag reader saved it there), so nobody types it. No wallet is needed: a score is kept under the handle.
// The rules then hold every later step to it: the trade record is refused unless its handle and stake match this
// record, and so is the win record.
const tradeId = "TRADE_ID"
const call = get("calls/CALL_ID")
assert(call !== null && typeof call.handle === "string" && /^[a-z0-9_]{1,15}$/.test(call.handle), "call_has_no_handle")
assert(get("fundbuys/" + tradeId) === null, "already_bought")
set("fundbuys/" + tradeId, { mint: "MINT", usdcIn: 0, slippageBps: 100, tradeId, handle: call.handle })

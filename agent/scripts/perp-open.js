// Data script: the on-chain record of a perp the fund manager just opened from the treasury.
// Write it the moment the perp action is on chain and BEFORE the trade record: the trade rule refuses a perp trade
// without it, and the win rule later checks a perp win against it (same handle, same stake).
// It is written once and can never be changed, so it is fixed before anyone knows how the trade ends.
// readPaths: ["perpopens/<tradeId>", "calls/<callId>"]. Fill every CAPS value.
const tradeId = "TRADE_ID"
const call = get("calls/CALL_ID")
// The caller's X handle is read from the call's own record (the tag reader saved it there). Never typed. No wallet is needed.
assert(call !== null && typeof call.handle === "string" && /^[a-z0-9_]{1,15}$/.test(call.handle), "call_has_no_handle")
assert(get("perpopens/" + tradeId) === null, "already_recorded")
const marginUsdc = 0 // the margin put up, in micro-USDC, copied exactly from the perp action's receipt
const leverageTenths = 10 // 10 is 1x, 30 is 3x, the most
assert(marginUsdc > 0 && leverageTenths >= 10 && leverageTenths <= 30, "bad_numbers")
set("perpopens/" + tradeId, { handle: call.handle, marginUsdc, leverageTenths, side: "long", market: "PERP_MARKET_ADDRESS", tradeId })

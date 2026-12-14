// Data script: send USDC from the `payout` account back to the treasury. ONLY on the creator's word, said for this move.
// File it with the creator's approval asked for (creatorApproval true), so it runs only if they approve it.
// The record carries no address: the hook always sends to the treasury (constants.TREASURY in policy.json).
// This and a caller's own withdrawal are the only ways money leaves `payout`. It takes from what callers have not
// withdrawn yet, so say in the request how much stays for them.
// readPaths: ["payoutreturns/<id>"]. Amount in micro-USDC.
const id = "RETURN_ID"
const usdc = 0 // read `payoutreturns/x` query `payoutUsdc` just before; never more than the account holds
const why = "WHY, in the creator's words"
assert(usdc > 0, "nothing_to_return")
assert(get("payoutreturns/" + id) === null, "already_returned")
set("payoutreturns/" + id, { usdc, why })

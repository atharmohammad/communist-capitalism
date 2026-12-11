// Data script: open the records a score is kept in. Both start at zero; only a win record's hook adds points.
// STEP "pot": once ever. readPaths: ["pot/official"].
// STEP "share": once per caller, the first time they win. readPaths: ["shares/<wallet>", "handles/<handle>"].
const STEP = "pot"
if (STEP === "pot") {
  assert(get("pot/official") === null, "pot_already_open")
  set("pot/official", { points: 0, reachedUsdc: 0, halfUsdc: 0, paidUsdc: 0 })
}
if (STEP === "share") {
  // The wallet is read from the handle's own record, the one the caller wrote when they connected X. Never typed.
  const link = get("handles/HANDLE")
  assert(link !== null && typeof link.wallet === "string" && link.wallet.length > 30, "caller_has_no_wallet")
  assert(get("shares/" + link.wallet) === null, "share_already_open")
  set("shares/" + link.wallet, { wallet: link.wallet, points: 0, paidUsdc: 0 })
}

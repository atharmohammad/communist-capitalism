// Data script: open the records a score is kept in. Both start at zero; only a win record's hook adds points.
// STEP "pot": once ever. readPaths: ["pot/official"].
// STEP "book": once ever, while no trade is open. The count of open trades starts at zero. readPaths: ["book/official"].
// STEP "share": once per caller, the first time they win. readPaths: ["shares/<handle>"].
// A share is kept under the caller's X handle, lower case. No wallet is needed to earn it: the handle's owner
// claims it later by signing in on the site and connecting X.
const STEP = "pot"
if (STEP === "pot") {
  assert(get("pot/official") === null, "pot_already_open")
  set("pot/official", { points: 0, reachedUsdc: 0, payUsdc: 0, paidUsdc: 0 })
}
if (STEP === "book") {
  assert(get("book/official") === null, "book_already_open")
  set("book/official", { open: 0 })
}
if (STEP === "share") {
  const handle = "HANDLE" // exactly as on the trade's buy or open record
  assert(/^[a-z0-9_]{1,15}$/.test(handle), "bad_handle")
  assert(get("shares/" + handle) === null, "share_already_open")
  set("shares/" + handle, { handle, points: 0, paidUsdc: 0 })
}

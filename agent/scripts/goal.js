// Data script: the goal. Only when the fund holds $100,000 in USDC, counted on chain in the treasury and the fund
// account together. Close every trade first: the whole fund is paid out, and after this record the bot stops
// (the rules refuse every new buy, trade and win). Tell the creator before any of it: this pays real money out.
// STEP "goal": once. readPaths: ["pot/official", "goal/official"].
// STEP "pay": once per wallet with points, after the whole fund is in the fund account.
//             readPaths: ["pot/official", "shares/<wallet>", "sharepays/<wallet>"].
const STEP = "goal"
const pot = get("pot/official")
assert(pot !== null, "no_pot")
if (STEP === "goal") {
  assert(pot.reachedUsdc === 0 && get("goal/official") === null, "goal_already_written")
  const fundUsdc = 0 // treasury USDC plus fund account USDC, in micro-USDC, read from the chain just before
  assert(fundUsdc >= 100000000000, "not_at_the_goal")
  set("goal/official", { fundUsdc })
}
if (STEP === "pay") {
  const wallet = "WALLET"
  const share = get("shares/" + wallet)
  assert(pot.reachedUsdc > 0 && pot.points > 0, "goal_not_written")
  assert(share !== null && share.points > 0 && share.paidUsdc === 0, "nothing_owed_or_already_paid")
  assert(get("sharepays/" + wallet) === null, "already_paid")
  // The rule's own sum: the whole fund as counted at the goal, divided by all points, rounded down, times this wallet's points.
  const usdc = Math.floor(pot.payUsdc / pot.points) * share.points
  set("sharepays/" + wallet, { usdc })
}

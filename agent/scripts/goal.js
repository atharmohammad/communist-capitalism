// Data script: the goal. Only when the fund holds $100,000 in USDC, counted on chain in the treasury and the fund
// account together. Close every trade first: the whole fund is paid out, and after this record the bot stops
// (the rules refuse every new buy, trade and win). Tell the creator before any of it: this pays real money out.
// Right after STEP "goal" lands and stats/official.goalReachedAt is set: post the one goal tweet from the bot, word for word
// (docs/trading.md, the goal, step 3): "$100 to $100,000. Paying the comrades. Back soon, don't touch anything."
// STEP "goal": once. readPaths: ["pot/official", "goal/official"].
// STEP "pay": once per handle with points, after the whole fund is in the fund account.
//             readPaths: ["pot/official", "shares/<handle>", "sharepays/<handle>", "handles/<handle>"].
//             A share is paid to the wallet the handle's owner claimed it with: `handles/<handle>.wallet`, a record only
//             the person X confirmed as that handle's owner can write. The script reads it; nobody types a wallet.
//             A handle nobody has claimed yet cannot be paid: its part stays in the fund account until its owner signs in
//             on the site and connects X. Never pay a handle's share to a wallet from anywhere else.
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
  const handle = "HANDLE"
  const share = get("shares/" + handle)
  assert(pot.reachedUsdc > 0 && pot.points > 0, "goal_not_written")
  assert(share !== null && share.points > 0 && share.paidUsdc === 0, "nothing_owed_or_already_paid")
  assert(get("sharepays/" + handle) === null, "already_paid")
  const link = get("handles/" + handle)
  assert(link !== null && typeof link.wallet === "string" && link.wallet.length > 30, "handle_not_claimed_yet")
  // The rule's own sum: the whole fund as counted at the goal, divided by all points, rounded down, times this handle's points.
  const usdc = Math.floor(pot.payUsdc / pot.points) * share.points
  set("sharepays/" + handle, { usdc, to: link.wallet })
}

// Data script: the goal. Tell the creator before any of it: after this the bot stops and real money is paid out.
// The rule refuses the goal record unless ALL of this is true on chain:
//   - the treasury alone holds at least $100,000 in USDC (`fundUsdc` is at most the treasury's USDC),
//   - the fund account holds no USDC (everything went back with fund-pay.js),
//   - the count of open trades, `book/official.open`, is 0 (every trade has its end record: end.js).
// Its hook opens the pot (`payUsdc` = `fundUsdc`, the whole fund), and makes the `payout` account.
// From this record on the rules refuse every new buy, perp open and win.
// readPaths: ["pot/official", "goal/official", "book/official"].
//
// After it lands, in this order (docs/trading.md, the goal):
//   1. Set stats/official.goalReachedAt at once.
//   2. Post the one goal tweet from the bot, word for word:
//      "$100 to $100,000. Paying the comrades. Back soon, don't touch anything."
//   3. File ONE app funding of exactly `pot/official.payUsdc` from the treasury into the account `payout`.
//      The creator approves it. Nothing else moves the money there.
//   4. Nothing more from the agent. Each handle's owner withdraws on the site with their own wallet
//      (`sharedraws/<handle>`). The agent cannot pay a caller: no record type lets it.
//   5. Money leaves `payout` any other way only back to the treasury (payout-return.js), on the creator's word.
const pot = get("pot/official")
assert(pot !== null, "no_pot")
assert(pot.reachedUsdc === 0 && get("goal/official") === null, "goal_already_written")
const book = get("book/official")
assert(book !== null && book.open === 0, "a_trade_is_still_open")
const fundUsdc = 0 // the treasury's USDC alone, in micro-USDC, read from the chain just before
assert(fundUsdc >= 100000000000, "not_at_the_goal")
set("goal/official", { fundUsdc })

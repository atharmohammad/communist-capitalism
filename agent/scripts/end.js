// Data script: a trade is over. Run it once per trade at its close, win or loss, after the sale (spot) or after the
// position is closed and the collateral is back in the treasury (perp). Its hook takes one off the count of open
// trades (`book/official.open`); the goal record is refused while that count is above zero.
// Spot: the rule checks the chain. The fund account must hold none of the token the buy record bought, so sell all of it first.
// Perp: the chain cannot read Phoenix, so this is the agent's record. Write it only after the close's receipt.
// Order at a spot close: fund-sell.js, win.js (if it won), fund-pay.js, then this.
// readPaths: ["book/official", "ends/<tradeId>", "fundbuys/<tradeId>"] or, for a perp, "perpopens/<tradeId>".
const tradeId = "TRADE_ID"
const VENUE = "spot" // or "perp"
assert(get("ends/" + tradeId) === null, "already_ended")
const book = get("book/official")
assert(book !== null && book.open > 0, "no_open_trade_counted")
assert(get((VENUE === "spot" ? "fundbuys/" : "perpopens/") + tradeId) !== null, "no_open_record")
set("ends/" + tradeId, { venue: VENUE })

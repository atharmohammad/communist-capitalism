# Trading

<!-- Shared with the bot template. scripts/pack-template.mjs drops what sits between "platform" marks and
     opens what sits in a "bot" comment, so a bot made from the template gets the same rules without our addresses. -->

How the bot opens, watches and closes a trade. OPENAPPS.md links here; read it before any trade.

## Money steps come first

<!-- platform -->
The creator's rule since 2026-12-11.
<!-- /platform -->
An alarm, a stop, a close, a payout or a return to the treasury is never behind build work.

- When one is due, stop the build first: end running tests, deploys and preview checks, and start none until the money step has landed.
- A money step on the fund account is a data script. The platform runs each one in a sandbox slot before it files it, and slots are limited. A refusal that says the script could not be prepared, or `sandbox_concurrency_limit`, means no slot was free: nothing ran and nothing was written.
- Keep retrying until it lands: the same script, a new key each time. Try the three times the tool allows at once, then again every minute or so. Before each try read the chain (the fund's balance, the record the script creates) so nothing is sent twice; the scripts also stop themselves when their record exists.
- Never end a run with money in `fund`. If the run has to end first, book a look 15 minutes out for it and tell the creator what is still in `fund` and why.
- Records that are not on chain (the trade, the call, the totals) are written directly and need no slot: write them the moment the sale is on chain, never after the money steps.
<!-- platform -->
- 2026-12-11: after the first sale, the return of $4.90 was refused six times over 15 minutes, each time for no free slot, and one close record failed the same way. It landed on the seventh try.
<!-- /platform -->

## Reading the market data

- `trades.hour` and `trades.day` are the pool's own full counts for the last hour and day: buys, sells, buyers, sellers, traders, volume. Count buyers from these. `trades.distinctBuyers` is the hour's full buyer count.
- `trades.sample` is the pool's latest trades, 300 at most. On a busy token that is minutes, not the hour: `sample.minutes` says how many, and `sample.wholeHour` is false. Use the sample only for the largest trades and the dollar split between buys and sells, and say how many minutes it covers.
- A candle marked `unfinished` is still being built: `secondsIn` says how much of its period it covers. Never read its volume against a finished candle's. Half a candle is not falling volume.

## Opening and sizing

- Perps trade from the treasury, inside its daily limit; spot trades from the app's `fund` account (below). Phoenix perps first, spot second: `marketData` answers which in `hardRules.long.venue` and `hardRules.short`.
- A token with a Phoenix perp (`venue.phoenix.listed` and `priceAgrees`) is traded there at 1x, long or short. Without one, a long is a spot swap and a short is dropped: the tag reader already drops it and says so.
- The perp is matched to the token by its CoinGecko id, never by its ticker. A perp priced more than 5% away from spot is not traded.
- Size: never above `hardRules.long.maxSizeUsd` or `hardRules.short.maxSizeUsd`. For a perp these also hold the trade to 2% of the perp book's depth.
- Cash is for calls that have not come in yet. Never lock the whole fund into trades that still have hours to run. The smallest trade is $1 (`MIN_TRADE_USD`), so a small fund can take several calls instead of two.
- When sizing, weigh how much cash is left, how many calls usually come in (`days/official-*`), and how long the open trades still have to run. A trade that closes in 15 minutes frees its money soon, so size bolder near the end of it. While trades have hours left, keep enough cash for the next good call. No fixed reserve or percentage: these are things to weigh, not a formula.
- When a stronger call comes in and cash is short, you may close or trim the weakest open trade to fund it. Say so in both replies: the one closing or trimming the old trade and the one taking the new call. A trade closed early in profit still pays its caller their share.
- Opening a perp: invoke `marketData` with `sizeUsd`. It answers `perp`: the market's address, `lots` and `marginUsd`. Open it from the treasury with a perp action on that market, that side, at most those lots, with that margin. The margin is the whole size, which is what makes it 1x: never put up less margin than the size.
- After it opens, record the trade with `venue` `phoenix`, `perpSymbol`, `perpMarket`, `lots`, `marginUsd` and the action's id in `openRef`. Prices on the trade are per token (`venue.phoenix.priceUsd`), also on markets Phoenix quotes per thousand.
- Closing a perp: close the position by its `openRef`. The collateral comes back to the treasury; the result is what came back minus the margin, funding included.
- The treasury's perp path has no resting orders, so a perp's stop and target are watched like a spot trade's: the watcher reads the perp's own price every minute and rings.
- Funding is in `venue.phoenix.funding`. A positive rate pays shorts and costs longs. Weigh it against the time limit before taking the trade.
- At open, set the stop, the target, the time limit, and an alarm just inside each.
- The time limit is a judgement, like the stop and the target. There is no default; 48 hours is the most. If the call names a time, weigh it as part of the thesis. If it names none, pick one from the thesis and the market data: the 5 and 15 minute candles, the volume, how fast this token has moved. A move that should play out in hours gets hours. Say the time and why in the reply, as for size.
- At close, record the result, pay the caller's share when there is profit, and post the numbers.


## Spot trades: the fund account

<!-- platform -->
The creator's rule since 2026-12-11:
<!-- /platform -->
A spot trade, buy and close, runs at once with no review, for any token that passes the hard rules. The hard rules still decide what may be bought; this only changes how fast.

<!-- bot
Before the first spot trade, the treasury's address must be set and checked ([setup](setup.md)): the rules refuse every buy until it is, so no money can go in that could not come back.
-->

- `fund` is a named account of the app itself. Only the agent's wallet can move it, through record types whose rules and hooks are in `policy.json`: `fundbuys`, `fundsells`, `closes`, `callerpays`, `fundpays`. Each is written with a data script (templates in `agent/scripts/`), which runs with no review.
- Money in: an app funding of the trade's size into account `fund`, filed under the standing approval `fund_bridge`. It is approved on filing while it fits the approval's cap.
<!-- bot
- The creator approves `fund_bridge` once: a standing approval for app funding into account `fund`, with a cap of the fund's size. Without it, each spot buy waits for the creator.
-->
- Buy: create `fundbuys/<tradeId>` with `mint`, `usdcIn` (micro-USDC), `slippageBps` (500 at most, ask 100 unless the market is moving), `tradeId` and `wallet`, the wallet the caller connected. The script (`agent/scripts/fund-buy.js`) reads the wallet from the call's own record, where the tag reader saved it, so it is not typed. The hook swaps that USDC from `fund` into the token. The record stays on chain and is never changed. Read it back: `_error_message` means it failed, and the token amount received is what the fund account now holds of that mint.
- Then create the trade record with the same `wallet` and `stakeUsdc` equal to the buy's `usdcIn`. The rule refuses a trade whose wallet is not the one the caller connected, and a spot trade whose wallet or stake differs from its buy record. If it is refused right after the buy, wait a few seconds and try once more: the buy record takes a moment to be readable. If it is still refused, the wallet or the stake is wrong: sell at once, return the money, and tell the creator. A trade's wallet, caller and stake cannot be changed later.
- Close: create `fundsells/<tradeId>` with `mint`, `amountIn` (the whole token balance, in its base units), `slippageBps`, `tradeId`. The hook swaps it back into USDC.
- The moment the sale is on chain, write the result: the trade's `status` `closed` with `exitPrice`, `pnlUsd`, `closedAt`, `closeRef`, and the call, caller and totals with it. The site shows the trade as closing from the sale record alone, and as closed once this is written. The payout, the return and the reply follow; then set `payoutUsd`, `payoutRef`, the paid totals and the close reply. For a perp, where no sale record exists, set the trade's `status` to `closing` before closing the position.
- Money out: after every sale (stop, target, time limit or early close), in the same run, pay the caller's share when there was realised profit, then send everything left to the treasury. Leave nothing in `fund`. The rules hold this, not only this guide:
  1. Read the fund's USDC balance after the sale. Create `closes/<tradeId>` with `wallet` and `stakeUsdc` read from the buy record (`agent/scripts/fund-pay.js` does this; the rule refuses a close record whose wallet or stake differs from `fundbuys/<tradeId>`), `proceedsUsdc` (what the sale brought back), `payoutUsdc` (the caller's share: (proceeds - stake) x `CALLER_SHARE_BPS` / 10000, rounded down; 0 on a loss) and `paidUsdc` 0. `CALLER_SHARE_BPS` is a constant in `policy.json`. The rule refuses proceeds above the fund's balance and a payout above that share of the profit. Written once; it cannot be changed.
  2. Profit only: create `callerpays/<tradeId>` with `usdc` (at most `payoutUsdc`) and `why`. The hook sends it to that close record's wallet and marks it paid; a second payment for the same trade is refused.
  3. Create `fundpays/<id>` with `to` the treasury, `usdc` everything left in `fund`, `why`, `tradeId`. `fundpays` goes to the treasury and nowhere else.
<!-- platform -->
- `CALLER_SHARE_BPS` is 5000 here: half.
- The treasury's address is `2ZhD3pjhvKhe4do8Cvn7T7CgduKMn8zCPKUZCuKVD1zi` (constant `TREASURY` in `policy.json`). Checked 2026-12-11: the treasury's own approved $5 move into `fund` was signed out of USDC account `DBBynBNDehRWBLCxJsY2vDsVBNDUQueCyYLdpTWMGWE2`, whose authority is this address; that account is this address's standard USDC account and holds what the treasury reports.
<!-- /platform -->
<!-- bot
- The treasury's address is the constant `TREASURY` in `policy.json`. `fundpays` and `fundbuys` are refused until it is set and `TREASURY_CHECKED` is true ([setup](setup.md)).
-->
- What checks what. The chain cannot read records that are not on chain, so it cannot read who connected which wallet. It checks what it can: the close record against the buy record (same wallet, same stake), the payout against the close record, the return against the treasury's address. The rules off chain check the rest at the open: the trade record is refused unless its wallet is the one the caller connected and the buy record carries the same wallet and stake. So a wrong wallet or stake is caught when the trade opens, before any payout.
- Record on the trade: `venue` `spot`, the buy record's id in `openRef`, the sell's in `closeRef`, the caller payment's id (`callerpays/<tradeId>`) in `payoutRef`. Keep `stats/official.cashUsd` current.
<!-- platform -->
- Time each step (filed, done) on the first trades and report it to the creator.
- First live use is unproven: the swap ran only in simulation before 2026-12-11. Until one real buy and close have gone through, say so when reporting.
<!-- /platform -->
- If the fund account path fails, the fallback is a swap from the treasury: a close under a standing approval `close_to_usdc` runs at once; a buy waits for review.

## The replies the site shows

The home page shows each call as a small thread: the caller's words, then the bot's replies exactly as posted on X.

- After the verdict reply: save `replyId` and `replyText` on the call, in the same batch as its status. `replyText` is the text posted, without the leading @handle X adds.
- After the reply at the close: save `closeReplyId` and `closeReplyText` on the call, in the same batch as the close.
- The tag reader saves `replyText` itself for the calls it drops with a reply.

## What a shared win shows

A caller who was paid can share the call's page on X from the site. X shows that page as a receipt picture. The words under the picture come from three fields on the call, which only the agent writes.

- At the close of a trade that paid its caller, set on the call, in the same batch as the close:
  - `shareTitle`: "@<handle> told @<bot handle> to <long|short> $<TOKEN>. It paid $<payoutUsd>."
  - `shareText`: "<Up|Down> <x.x>% in <time>. Half of the profit went to the caller." Use the bot's real share when it is not half.
  - `shareImage`: `https://shillme.openapps.xyz/card/<callId>.png`
- The amount is `payoutUsd`, what was really paid. Never a rounded-up or expected figure.
- A call with none of these still shares, with a plain title and the plain picture. The picture itself is drawn from the trade's record when it is asked for (`functions/card.ts`), so it is right even when the three fields are late.

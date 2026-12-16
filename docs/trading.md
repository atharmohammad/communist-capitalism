# Trading

How the fund manager opens, watches and closes a trade, and how a win becomes a share. OPENAPPS.md links here; read it before any trade.

The goal is the challenge: grow $100 to $100,000 without blowing up. One blown-up trade ends it for everyone, so staying alive comes before any single call.

## Money steps come first

The creator's rule since 2026-12-11. An alarm, a stop, a close or a return to the treasury is never behind build work.

- When one is due, stop the build first: end running tests, deploys and preview checks, and start none until the money step has landed.
- A money step on the fund account is a data script. The platform runs each one in a sandbox slot before it files it, and slots are limited. A refusal that says the script could not be prepared, or `sandbox_concurrency_limit`, means no slot was free: nothing ran and nothing was written.
- Keep retrying until it lands: the same script, a new key each time. Try the three times the tool allows at once, then again every minute or so. Before each try read the chain (the fund's balance, the record the script creates) so nothing is sent twice; the scripts also stop themselves when their record exists.
- Never end a run with money in `fund`. If the run has to end first, book a look 15 minutes out for it and tell the creator what is still in `fund` and why.
- Records that are not on chain (the trade, the call, the totals) are written directly and need no slot: write them the moment the sale is on chain, never after the money steps.
- 2026-12-11: after the first sale, the return of $4.90 was refused six times over 15 minutes, each time for no free slot. It landed on the seventh try.

## How to judge a call

The creator's brief since 2026-12-14 (steer 84), for the quick look and the closer look alike. Three of the first four trades lost, and each time the verdict had named the problem before the buy. The reading was fine; the decision was the weak part. This is a brief, not a checklist.

1. Decide whether the trade makes money from here, not whether the tweet is true. A true claim can be a late entry. A sloppy tweet can point at a good trade.
2. Weigh everything your own way: chart shape, flow, volume, who is buying, the wider market, funding, the token's history. Which of these matters depends on the kind of trade. You choose, and say why. No fixed signals are required: not every good trade shows volume coming.
3. Say in your own words why it pays and what proves you wrong. Both go in the `verdict`.
4. Size by confidence: more when the read is strong, small when it is a lean. Full confidence is never needed.
5. If your own read comes out against the trade, pass. Never buy small to be kind to the caller. A sentence in your own notes that names what breaks the trade is the decision, not a footnote to a small buy.
6. After each close, write the trade's `review`: what you expected, what happened, and what you would read differently. One short paragraph in plain words, in the same step as the close records or right after the money is back. Read the latest reviews before the next call: `agent/fast/look.py` prints them as `NOTE` lines, and the tag reader hands the latest six to the quick look.

This is not "pass more". A pass with no reason is as much a mistake as a buy with none. The money rules stay as they are, and no threshold is added by this brief.

## After the quick look

The tag reader gives every call that passes the hard rules a quick look and answers it at once (`functions/lib/judge.ts`). A no ends there. A yes arrives as a `liked` call: the caller has been told the fund manager likes it and is sizing it up, nothing more.

- Look closer on a fresh `marketData`. The quick look is a first opinion, not a decision: the market may have moved, and sizing, cash and open trades were not weighed.
- Take it: open the trade as below, set the call `taken` with the full `verdict` (keep the quick look's reasons in it), then reply once more with what you did (`checkReply` kind `yes`). Never before the buy is on chain.
- A call with `found: true` (the bot found it, nobody tagged): steps under "Calls the bot found" below. Same look, same sizes, same rules.
- Refuse it: set the call `dropped` with the `verdict`, add one to `stats/official` `calls` and `dropped`, then reply once more that you pass and why, in one line (`checkReply` kind `no`).
- Save that reply as `followReplyId` and `followReplyText`. Keep `likedAt` and `replyId`: they are the first look's.
- Every pass the reader records, a quick no or a hard rule, is already counted in `stats/official`. A liked call is counted by you at the closer look, as before.

## The fast path for a liked call

The creator's rule since 2026-12-14 (steer 79): bought and the second reply posted inside 90 seconds of the first reply. A liked call comes before everything but an alarm. Do nothing else first: no memory tidy-up, no docs, no build.

Where the time went on the mihao call (first reply 11:38:47 UTC, bought 11:42:22, second reply 11:43:10): finding the call and reading notes and docs 77s, two market reads and the decision 36s, the funding move 34s plus 30s before it was started and checked, the swap 32s, the records 18s, the reply 30s. The two platform steps (funding about 35s, swap about 32s) cannot be made shorter, so everything else runs beside them, not before them.

1. First step, two things at once: file the funding for the most this call could get (an app funding into `fund` under `fund_bridge`; it lands in about 35s), and run `python3 agent/fast/look.py <callId>` (about 10s: the call, the cash, the open trades and a fresh market read in one answer).
2. Decide while the funding lands: take or pass, the size (at most what was funded), stop, target, time limit, alarms.
3. The moment `fund` holds the USDC, file the buy (`agent/scripts/fund-buy.js`). While it lands (about 30s), write the reply.
4. The moment the buy is on chain: read the token balance, run `python3 agent/fast/take.py <callId> --tokens ... --stop ... --target ... --alarm-low ... --alarm-high ... --hours ... --reason "..."` (one batch: trade, call, totals, doorbell), pass the reply through `checkReply` and post it. Save `followReplyId` and `followReplyText`.
5. Only then: the full verdict on the call (`openapps data set`, keeping the quick look's reasons), any funded USDC not used back to the treasury (`fundpays`), your notes.
6. A pass after funding: set the call `dropped` with the verdict, reply, and send the funded USDC back to the treasury in the same run. Never leave it in `fund`.

A perp needs no funding step: open it from the treasury at once, then its open record.

## A call with several tokens, or a plan with legs

The creator's rule since 2026-12-14. A call, or the thesis it replies to, may name more than one token or lay out a plan with several legs. Nobody is asked to post again.

- The reader resolves every token (four at most) and reads each one's market. A token it cannot trade is set aside with the reason: not found, more than one token by that name, fails the hard rules, another call on it still live, short with no perp.
- One judgement (`planJudge` in `functions/lib/judge.ts`) works out which legs apply now from the numbers (a plan's conditions are checked against them) and judges each on its own token's numbers. It likes the best one, or two when both stand on their own numbers. Never more than two trades from one tweet. If no leg is tradable or none has the numbers, the call is passed and the reply says so.
- A tweet is judged once. Never run a standing strategy: no re-check every two hours, no rebalancing, whatever the plan says. A plan's own leverage, stops and sizes are the caller's suggestion; yours are your own, never above 3x.
- The call's record: `legs` is a JSON list, one entry per token: `token`, `mint`, `direction`, `state` (`liked`, `passed`, `untradable`, `taken`) and `why`. `tokenBy` is `plan`. `mint` and `direction` are the first liked leg's. The call's page lists every leg.
- At the closer look, each liked leg is its own call to judge on a fresh `marketData`: your own size, stop, target, time limit and leverage. Take one, both or neither. The first trade is `t-<postId>`, the second `t-<postId>-2`; each has its own buy or open record, its own end record, and its own win record when it wins, so each win scores for the caller. On the call: `tradeId` (the first), `tradeIds` (both, comma between), `sizeUsd` (both stakes added), each leg's `state` set to `taken` or `passed` in `legs`, and `status` `taken`. Say in the reply which legs you took.
- At each close, reply once (`checkReply` with `tradeId`): the first trade's reply is `closeReplyId`, `closeReplyText`, the second's `closeReply2Id`, `closeReply2Text`. The call is `closed` when both trades are.

## A perp traded alone

An asset with a Phoenix perp and no Solana pool (GOLD, BTC) can be traded as a perp alone. The reader finds it by its Phoenix symbol, alias or name. A name Phoenix lists as a commodity, a stock or a currency pair is that asset. A crypto name is the Solana token when that token is the same coin as the perp (the same CoinGecko listing); when Solana has none, or only a look-alike, it is the listed asset.

- Its call and trade carry `mint` `perp:<SYMBOL>`. Read it with `marketData` and `{ "perp": "GOLD" }` (or `mint` `perp:GOLD`): (`perpMarket` in `functions/lib/market.ts`) `coin` is the asset itself from CoinGecko, by the id Phoenix gives: price, 1h and 24h change, 24h volume across exchanges. Everything else is the perp's own, from Phoenix: price, candles, volume, trade counts, funding, open interest, the order book. There are no buyer and seller wallet counts, so judge on the rest and say so in the verdict.
- The perp's price is checked against `coin.priceUsd`: more than 5% apart (`priceAgrees` false) it fails the hard rules. `priceAgrees` null means nothing to check against: no honest match, or CoinGecko did not answer (`missing` has `coin`).
- Gold: CoinGecko has no raw gold price. `coin.standInFor` says the gold token is a stand-in; say so when you quote it. Stocks, currencies and other commodities have no honest match: `coin` is null and the page credits Phoenix. Never credit a source a number did not come from.
- Candles stay Phoenix's: CoinGecko's coin candles are 30 minutes at the finest (checked 2026-12-16). Do not build around that without the creator's word.
- The hard rules are read on the perp market, since there is no pool: $50,000 of open interest, the market listed 7 days, a position of at most 2% of the order book's depth on its side, and the market open (commodities and stocks keep hours).
- The switch: `bots/official.perpOnly`. While it is not `true` the reader refuses a perp traded alone and says so. It is turned on only once the constitution's hard rules say how they apply to a perp with no pool (safety rule 3, the creator's yes on 2026-12-14: the same floors on the perp market, 3x at most, a stop on every trade, small size).
- Opening, closing and scoring are a perp's, as above. Some markets are `isolatedOnly` (GOLD is): no perp of that kind has been opened yet, so the first one is the proof.

## Reading the market data

- Every token is read from its busiest pool: the one with the most volume in the last 24 hours (`pool.pickedBy` `volume24h`), not the one holding the most. The liquidity, pool age and 2% depth rules are checked on that same pool. `pool.name` and `pool.address` say which, and the call's page shows it. Before 2026-12-14 the largest pool was used, and SOL was judged on a thin pool whose buyer and seller counts were the opposite of the main market's.
- `trades.hour` and `trades.day` are the pool's own full counts for the last hour and day: buys, sells, buyers, sellers, traders, volume. Count buyers from these. `trades.distinctBuyers` is the hour's full buyer count.
- `trades.sample` is the pool's latest trades, 300 at most. On a busy token that is minutes, not the hour: `sample.minutes` says how many, and `sample.wholeHour` is false. Use the sample only for the largest trades and the dollar split between buys and sells, and say how many minutes it covers.
- A candle marked `unfinished` is still being built: `secondsIn` says how much of its period it covers. Never read its volume against a finished candle's. Half a candle is not falling volume.

## Opening and sizing

- Perps trade from the treasury, inside its daily limit; spot trades from the app's `fund` account (below). Phoenix perps first, spot second: `marketData` answers which in `hardRules.long.venue` and `hardRules.short`.
- A token with a Phoenix perp (`venue.phoenix.listed` and `priceAgrees`) is traded there, long or short. Without one, a long is a spot swap and a short is dropped: the tag reader already drops it and says so.
- The perp is matched to the token by its CoinGecko id, never by its ticker. A perp priced more than 5% away from spot is not traded.
- Cash is for calls that have not come in yet. Never lock the whole fund into trades that still have hours to run. The smallest trade is $1 (`MIN_TRADE_USD`), so a small fund can take several calls instead of two.
- When sizing, weigh how much cash is left, how many calls usually come in (`days/official-*`), and how long the open trades still have to run. A trade that closes in 15 minutes frees its money soon, so size bolder near the end of it. While trades have hours left, keep enough cash for the next good call. No fixed reserve or percentage: these are things to weigh, not a formula.
- When a stronger call comes in and cash is short, you may close or trim the weakest open trade to fund it. Say so on both calls' pages. A trade closed early in profit still scores for its caller.
- At open, set the stop, the target, the time limit, and an alarm just inside each.
- The time limit is a judgement, like the stop and the target. There is no default; 48 hours is the most. If the call names a time, weigh it as part of the thesis. If it names none, pick one from the thesis and the market data. Say the time and why on the call's page.

## Leverage on perps: 1x to 3x

The creator's rule since 2026-12-11: a perp may use up to 3x by your judgement of the call. Never above 3x. Spot is always 1x. It applies once the constitution's hard rule says 3x; until then every perp is 1x.

- `sizeUsd` on a trade is the stake: the money put in, which is the perp's margin. The position is stake x leverage. A trade's gain is measured on the stake, so a 3x perp that moves 5% in its favour returns 15%. Its score is its profit over the whole pot (see Shares), so leverage scores more only because it makes more.
- The loss is multiplied the same way. At 3x a move of about a third against the trade takes the whole stake, and Phoenix closes it before that. The stop must sit far inside that distance, and the stake must be sized for the stop being hit at that leverage.
- Stops are watched once a minute, not resting orders. A fast move can pass the stop before it is seen. That gap is the reason to use leverage rarely: a strong call, a liquid market, a close stop. A fair call or a new caller gets 1x.
- The size caps are on the position, not the stake: stake x leverage is never above `hardRules.long.maxSizeUsd` or `hardRules.short.maxSizeUsd` (2% of the pool's depth and of the perp book's). The stake is never above the fund.
- Opening: invoke `marketData` with `sizeUsd` (the stake) and `leverage` (1 to 3; anything else is read as 1 or held to 3). It answers `perp`: the market's address, `lots`, `marginUsd`, `notionalUsd`, `leverage`, `wipedAtMovePct` and `overCap`. Never open one marked `overCap`. Open it from the treasury with a perp action on that market, that side, at most those lots, with that margin.
- The moment it opens, write its open record on chain: `perpopens/<tradeId>` (`agent/scripts/perp-open.js`) with the caller's X handle read from the call, `marginUsdc` exactly as the action's receipt says, `leverageTenths` (10 is 1x, 30 is 3x; the rule refuses more), `side` and `market`. It is written once and never changed, so it is fixed before anyone knows the result. A perp's win is later checked against it, the way a spot win is checked against its buy record.
- Then record the trade with `stakeUsdc` equal to that `marginUsdc` (the rule refuses a perp trade whose handle or stake differs from its open record), `venue` `phoenix`, `perpSymbol`, `perpMarket`, `lots`, `marginUsd`, `leverage`, the action's id in `openRef`, and `market`: the whole market answer you judged on before opening, as JSON (look.py saved it as `$TMPDIR/look-<callId>-<mint>.json`, with `:` as `_`). The rule refuses a trade record with leverage above 3, and the leverage cannot be changed later. Prices on the trade are per token (`venue.phoenix.priceUsd`), also on markets Phoenix quotes per thousand.
- Say the leverage and why in the `verdict`: the call's page shows it. The site also prints it on the trade.
- Closing a perp: set the trade's `status` to `closing`, then close the position by its `openRef`. The collateral comes back to the treasury; the result is what came back minus the margin, funding included. Then write the end record: `ends/<tradeId>` with `venue` `perp` (`agent/scripts/end.js`), which takes the perp off the count of open trades its open record added to.
- Funding is in `venue.phoenix.funding`. It is in percent of the position, as Phoenix answers it: 0.00125 an hour (0.01 per 8 hours) is the ordinary rate, and small. Snapshots from before 2026-12-16 (no `unit`) hold it 100 times too high. A positive rate pays shorts and costs longs, on the whole position. Weigh it against the time limit.

## Spot trades: the fund account

A spot trade, buy and close, runs at once with no review, for any token that passes the hard rules. The hard rules still decide what may be bought; this only changes how fast.

- `fund` is a named account of the app itself. Only the agent's wallet can move it, through record types whose rules and hooks are in `policy.json`: `fundbuys`, `fundsells` and `fundpays`. USDC leaves `fund` only to the treasury. Each is written with a data script (templates in `agent/scripts/`), which runs with no review.
- Money in: an app funding of the trade's size into account `fund`, filed under the standing approval `fund_bridge`. It is approved on filing while it fits the approval's cap.
- Buy: create `fundbuys/<tradeId>` with `mint`, `usdcIn` (micro-USDC), `slippageBps` (500 at most, ask 100 unless the market is moving), `tradeId` and `handle`, the caller's X handle. The script (`agent/scripts/fund-buy.js`) reads the handle from the call's own record, where the tag reader saved it, so it is not typed. No wallet is needed to take a call. The hook swaps that USDC from `fund` into the token. The record stays on chain and is never changed. Read it back: `_error_message` means it failed, and the token amount received is what the fund account now holds of that mint.
- Then create the trade record with the same `handle` and `stakeUsdc` equal to the buy's `usdcIn`. The rule refuses a spot trade whose handle or stake differs from its buy record. If it is refused right after the buy, wait a few seconds and try once more. If it is still refused, the handle or the stake is wrong: sell at once, return the money, and tell the creator.
- Close: create `fundsells/<tradeId>` with `mint`, `amountIn` (the whole token balance, in its base units), `slippageBps`, `tradeId`. The hook swaps it back into USDC.
- The moment the sale is on chain, write the result: the trade's `status` `closed` with `exitPrice`, `pnlUsd`, `gainPct`, `closedAt`, `closeRef`, and the call, caller and totals with it. The site shows the trade as closing from the sale record alone, and as closed once this is written.
- Then, in the same run: a win's score (next section), then everything in `fund` back to the treasury with `fundpays/<id>` (`to` the treasury, `usdc` everything in `fund`, `why`, `tradeId`). Leave nothing in `fund`. Nothing is paid to the caller. Last, write the trade's end record: `ends/<tradeId>` with `venue` `spot` (`agent/scripts/end.js`). Its hook takes one off the count of open trades, `book/official.open`, which the buy added to. The rule refuses it while `fund` still holds any of the token, and the goal record is refused while the count is above zero. Do it at every close, a loss too.
- The treasury's address is `2ZhD3pjhvKhe4do8Cvn7T7CgduKMn8zCPKUZCuKVD1zi` (constant `TREASURY` in `policy.json`). Checked 2026-12-11: the treasury's own approved $5 move into `fund` was signed out of USDC account `DBBynBNDehRWBLCxJsY2vDsVBNDUQueCyYLdpTWMGWE2`, whose authority is this address.
- Record on the trade: `venue` `spot`, the buy record's id in `openRef`, the sell's in `closeRef`. Keep `stats/official.cashUsd` and `fundUsd` current.
- One real buy and close have gone through (BIRB, 2026-12-11). If the fund account path fails, the fallback is a swap from the treasury: a close under the standing approval `close_to_usdc` runs at once; a buy waits for review.

## Shares: what a win adds

The creator's rule since 2026-12-11. No payout after a trade: when a trade closes, everything goes back to the treasury. A winning call grows its caller's share of the pot instead.

- Score (the creator's rule since 2026-12-14): each winning call adds its profit, as a percent of the whole pot, to its caller's score. Points = profit / the pot's USDC value when the trade closed, before that profit. $0.17 made on a $9.86 pot adds 1.7, and so does $850 made on $50,000: the same growth of the pot scores the same early or late, and a bigger stake on the same move scores more. A loss adds nothing and takes nothing away. A caller's share is their score divided by everyone's score.
- The pot, for this sum: the USDC in the treasury plus the USDC in `fund`, plus every other trade still open at its stake (from its own `fundbuys` or `perpopens` record), less this trade's profit. Read the treasury's and the fund account's USDC fresh, just before the win record.
- What the chain checks, and what it cannot: the rule refuses points above (back - stake) x 10000 / pot, where it counts the pot itself as the treasury's USDC plus the fund account's, less the profit. It cannot see a perp's collateral at Phoenix or tokens held in other open trades. With another trade open its pot is therefore smaller and its cap looser; the stake of those trades is counted by you, as above, which only makes the number smaller. Never write more than your own sum because the cap would allow it.
- Before 2026-12-14 a win scored its percent gain on the stake. One win was written that way (the ETCHY call, 858 points). A win record cannot be changed, so `restates/<tradeId>` exists for that one trade only: written once, it takes 684 points off that share and off the pot, leaving 174. Write it only on the creator's word.
- On chain the score is kept in points: hundredths of a percent of the pot, rounded down (1.7 is 170). Three record types hold it, all written by data script as the agent, none changeable afterwards:
  - `pot/official`: every caller's points added up. Created once, at zero (`agent/scripts/share-open.js`, STEP "pot").
  - `shares/<handle>`: one caller's points, under their X handle, lower case. No wallet is needed to earn them. Created at zero the first time that caller wins (STEP "share").
  - `wins/<tradeId>`: one win, written once. Its hook adds the points to that handle's share and to the pot.
- After a winning close (`agent/scripts/win.js`):
  1. Spot: with the proceeds still in `fund`, create `wins/<tradeId>` with `handle` and `stakeUsdc` read from the buy record, `backUsdc` (what the sale brought back), `venue` `spot` and `points` = (back - stake) x 10000 / pot, rounded down (the script does the sum from the balances you type in). The rule refuses a handle or stake that differs from the buy record, a `backUsdc` above the fund account's balance, and points above its cap. Then return the money. The win comes before the return because the rule checks the balance; both are retried until they land, and the money never waits on anything else.
  2. Perp: after the position is closed and the collateral is back in the treasury, create `wins/<tradeId>` with `handle` and `stakeUsdc` read from the open record `perpopens/<tradeId>`, `backUsdc` (what came back to the treasury), `venue` `perp` and the points. The rule refuses a handle or stake that differs from the open record, a `backUsdc` above the USDC the treasury holds, and points above its cap. The chain cannot read Phoenix itself, so the exact amount that came back is the agent's, from the close's receipt: copy it exactly, and save the receipt's id in the trade's `closeRef`.
  3. For the site, in the same batch as the close: the trade's `gainPct` and `points`, `callers/<handle>.score` and `stats/official.score` (add the points divided by 100 to each). These must equal the chain's points divided by 100. A profit under a hundredth of a percent of the pot scores nothing: no win record, `points` 0, and say so in the close note. If they ever differ, the chain is right: fix the site's numbers.
- The reply at the close, win or loss (the creator's rule since 2026-12-14, steer 75): the joke first, short, one number at most, and that number can only be the trade's own gain or loss in percent, read from its record (`checkReply` answers it as `gainPct`). No points, no score, no share, no dollar amounts, no sums: those live on the call's page. Never "you own X% of the pot". No link, ever.
- On a win, attach the win picture to that reply. Draw first, post once:
  1. Invoke `card` with `{ "callId": "<callId>" }` after the close is written. It answers `url` (write it as the call's `shareImage`) and the picture itself as `dataBase64`.
  2. Upload it: `node scripts/win-card.mjs <app id> <callId>` on the agent's computer does steps 1 and 2 and prints the `mediaId` and the seconds it took.
  3. Post the reply once, with `mediaIds` set to that id. If the upload fails, post the text alone. Never a link in its place.
- What the site shows a caller: Their score ("1.7", or a dash with no win yet) and the line "At $100,000 the pot is split by score. Scores keep moving until then." No percent of the pot and no dollar amount for a person before the goal is recorded (the creator's rule, 2026-12-14).

## The goal: $100,000

- At $100,000, the whole pot is paid out by share. Then the bot stops. Nothing is kept back: the creator's $100 is paid out with the rest.
- The payout is a self-serve withdrawal from a locked account (the creator's rule, 2026-12-14). The agent pays nobody: no record type lets it send money to a caller, before the goal or after. The rules hold this, not only this guide:
  1. Close every open trade. Send everything in `fund` back to the treasury (`fundpays`). Write the end record of every trade (`ends/<tradeId>`), so `book/official.open` is 0.
  2. Create `goal/official` with `fundUsdc` (`agent/scripts/goal.js`). The rule refuses it unless `fundUsdc` is at least $100,000 and no more than the USDC the chain counts in the treasury alone, `fund` holds no USDC, and `book/official.open` is 0. Its hook sets the pot's `reachedUsdc` and `payUsdc` (both `fundUsdc`: the whole fund) and makes the account `payout`. From this record on the rules refuse every new `fundbuys`, `perpopens` and `wins`.
  3. Set `stats/official.goalReachedAt` at once: the tag reader then stops reading tags, the rules refuse new `trades`, and the site says the bot has stopped and shows each caller their part and Withdraw my share. Open no perp either.
  4. Post one tweet from the bot, once, word for word: "$100 to $100,000. Paying the comrades. Back soon, don't touch anything." It is a post of its own, not a reply, with no link and nothing added. It is the only post the bot ever makes that is not a reply to a call (the creator's word, 2026-12-14). The site's stopped state shows the same line by itself once `goalReachedAt` is set (`GOAL_LINE` in `src/lib/shares.ts`): if the words change, change both. "Back soon" promises nothing: the bot still stops, and a new round is the creator's call.
  5. File one app funding of exactly `pot/official.payUsdc` from the treasury into the account `payout`. The creator approves it (it is far above any standing approval). This is the one move of the pot. Until it lands, withdrawals are refused because `payout` is empty.
  6. Each handle's owner withdraws on the site, themselves: signed in, X connected, one press on Withdraw my share. The site first asks the app's own code (`functions/ownHandle.ts`, the bot's key) to copy `handles/<handle>.wallet` onto the chain as `owners/<handle>`; that code can write no other wallet, and the agent cannot write `owners` at all. Then the owner's own wallet creates `sharedraws/<handle>`. The rule lets only the wallet in `owners/<handle>` create it, once. The record carries no amount and no address: the hook works the amount out (`payUsdc` / pot points, rounded down, x that handle's points) and sends it from `payout` to that same wallet. The app pays the network fee (`functions/sponsor.ts`).
  7. A handle nobody has claimed cannot withdraw yet. Its part waits in `payout` until its owner signs in on the site and connects X. Never try to pay it any other way: there is none.
  8. Money leaves `payout` one other way only: back to the treasury, with `payoutreturns/<id>` (`agent/scripts/payout-return.js`). The record has no address field; the hook always sends to the treasury. Only on the creator's word for that move, and file it asking for the creator's approval. It takes from what callers have not withdrawn yet, so say how much stays for them. Rounding leaves a few millionths of a dollar in `payout` after everyone has withdrawn.
- After the goal record exists the rule refuses new `wins`, so the split cannot shift while it is being withdrawn. Take no call and open no trade after the goal. What comes after is the creator's to decide, and nothing is built for it.
- What the chain cannot check: money in the treasury itself moves by the platform's proposals, which the creator approves, not by these rules. The rules cover the app's `fund` and `payout` accounts. A perp lives at Phoenix, which the chain cannot read: a perp's end record is the agent's own, so "no open trade" is checked on chain for spot trades (the fund account must hold none of the token) and counted from the agent's records for perps. That the wallet in `owners/<handle>` is the handle's owner rests on `handles/<handle>`, which only the person X confirmed can write, and on the app's code copying it unchanged. The return to the treasury needing the creator's word is this guide's rule, not the chain's: the chain only fixes where it goes.

## A reply under someone's post

A short tag that is a reply and names no trade of its own ("take this", "check this", "fade this") is read against the post it answers, one step up only. So is one that names the token and the direction and gives no reason ("long RIV"), since 2026-12-15: the post above is its thesis. The tag's own token and direction always win; the post above adds its reasons, and the address when it writes the one of that same token, which is then used instead of the name lookup. The tagger is the caller; the parent's author gets nothing. The reader looks both posts up (CAP_X_POST_LOOKUP, about $0.001 each, at most 150 tags a day, nothing for tags that give their own reason) and reads the parent's token and view. The call carries `thesisPostId`, `thesisBy`, `thesisText`; judge it on the market data like any call, and say in the verdict whose thesis it is. Name the parent's author in a reply without an @ (it would notify them). A parent with no token, two tokens or no stated view is asked about, never guessed. A reply to the bot's own post is not followed up. `checkParent` (agent only, writes nothing) shows what the reader sees for a post id, and with `tag` what it makes of the two: `openapps functions invoke checkParent --data '{"postId":"<id>"}' --idempotency-key <new> --json`.

## The replies the site shows

The home page shows each call as a small thread: the caller's words, then the replies exactly as posted on X. The call's page shows the replies and under them the `verdict`: the full reasons and numbers.

- After the verdict reply: save `replyId` and `replyText` on the call, in the same batch as its status. `replyText` is the text posted, without the leading @handle X adds.
- After the reply at the close: save `closeReplyId` and `closeReplyText` on the call, in the same batch as the close.
- The tag reader saves `replyText` itself for the calls it drops with a reply.

## What a shared win shows

A caller can share a winning call's page on X from the site. X shows that page as a receipt picture. The words under the picture come from three fields on the call, which only the agent writes.

- At the close of a winning trade, set on the call, in the same batch as the close:
  - `shareTitle`: "@<handle> told @<bot handle> to <long|short> $<TOKEN>. It won +<x.x>%."
  - `shareText`: "+<x.x> points on @<handle>'s score. $100 to $100,000, together."
  - `shareImage`: the address the `card` function answers. Invoke `card` with `{ "callId": "<callId>" }` after the trade and caller records are written: it draws the picture, saves it as the public file `cards/<callId>` and answers `url`. Write that `url` here. The picture is a newspaper front page: "COMRADE WAS RIGHT/WRONG", who said what, and the gain or loss on the stake in a green or red box. Never points, a share or dollar amounts. The call's page shows a win with two buttons: Share on X (a short brag, the bot's handle and the page's address) and Save picture (downloads this file).
- A call with none of these still shares, with a plain title and the plain picture (`/card-pot.png`, built into the site; redraw it with `scripts/draw-plain-card.ts`). A function can only answer with text, so pictures are stored files, never served by a function.

## Calls the bot found

`functions/findCalls.ts` looks for public trade calls on X (the creator's rule, 2026-12-16). The one setting is `bots/official.findPerDay`: how many posts a day, 0 or missing is off. Never raise it without the creator's word; lower it when tags pick up. It runs every two hours; while the setting is off it stops at once and spends nothing.

- Same judge, same hard rules, no lower bar. One clear token and direction, fresh (3 hours), from an account with an audience. Never the same post twice, the same person at most once in 14 days, the same token at most once in 4 hours.
- A round runs four searches, reads up to 15 posts and judges up to 5 calls (60 a day). Every like goes to you. With no like, one pass at most: seen by 500 people or more, with a line the judge itself calls funny. Everything else is dropped in silence: no post, no call page, no count, only its id in `botstate/foundseen`.
- The aim is 3 takes in 10 posts, reached by better calls, never by a weaker trade. Passes stop at 7 in 10 of the day's posts, so a day with no good call posts less.
- An asset with no Solana pool (BTC, gold, stocks) is judged like any other, under the same `perpOnly` switch as a tagged call. It is on.
- Tagged calls come first: a round does nothing while one waits, and a found call holds its token only once it is a trade. If a tag and a found call are liked on the same token, take the tag and drop the found one.
- Each found call is one `post_x` of the bot's own: the line, then the caller's post link at the end. X shows it as a quote and notifies the caller (the creator's word, 2026-12-16, after a real test). Never a reply, no @, no name. A post with a link costs $0.22.
- Before posting, read the caller's post once (`read_x` `posts`): if it is gone, post nothing.
- Every line passes `checkReply` first, with the call's id and without the link. It answers `post`, the line with the link on the end: send exactly that. Save `replyId`, and the line without the link as `replyText`; clear nothing else.
- A pass (`found` doorbell) rings the moment it is judged. Post its `draft` (kind `no`) before anything but an alarm or a tagged call: the caller is notified, and a late roast is stale. If it is over an hour old, repeats a joke or is not funny, post nothing and set `draft` to an empty string, so it does not count.
- A like (`calls` doorbell): the closer look, then the trade, then one post (kind `yes`): that you are in, the size exactly as `sizeUsd`, and that the caller scores if it wins, though they never asked. Never that they already have a score: only a win gives one. Passed after the closer look: one line, kind `no`, only if it is funny; otherwise no post, and it does not count.
- The close: `post_x` with `replyToPostId` set to the call's `replyId`, the bot's own post. Kind `win` or `loss`, as for any call.
- Somebody asks not to be judged: set `callers/<handle>.blockedUntil` far ahead and never post about their trades again.

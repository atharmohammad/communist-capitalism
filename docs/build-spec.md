# Build spec

## 2026-12-11: Communist Capitalism (read this first)

The product changed on this day; docs/idea.md has the brief. This section says what is built for it. Where a section below disagrees (per-trade payouts, "paid to callers", create-a-bot, a bot's own site, the ranking by USDC paid), this section is right and that text is history.

Built:

- The name Communist Capitalism and the handle @trycommunist everywhere people read: site, set replies, share pictures, link previews, docs. The site's address is www.communistcapitalism.fun since 2026-12-13, and communistcapitalism.openapps.xyz still answers (it was shillme.openapps.xyz, then communistcapital.openapps.xyz, until 2026-12-12; both are gone).
- Create-a-bot is gone from the site and the menu; `/create` opens the home page. `create-bot/`, `template/`, `scripts/pack-template.mjs` and `scripts/test-template.mjs` are parked: the build no longer runs the packer, and they are not kept up with the rules.
- Shares in the data rules (`policy.json`, checked by `policy-tests/shares.json`): `pot`, `shares`, `wins`, `goal`, and since 2026-12-14 `book` and `ends` (the count of open trades), `owners` (a handle's wallet, copied on chain by `functions/ownHandle.ts`), `sharedraws` (a handle owner's own withdrawal) and `payoutreturns` (back to the treasury), all on chain. `sharepays` is removed: the agent cannot pay a caller, before the goal or after. docs/trading.md has the steps; `agent/scripts/` has `share-open.js`, `win.js`, `end.js`, `goal.js`, `fund-pay.js`, `payout-return.js`. The site's button is `src/components/share-draw.tsx`.
- For the site: `callers/<handle>.score`, `stats/official.score`, `stats/official.goalReachedAt`, and on a trade `gainPct`, `points`, `leverage`. Share maths: `src/lib/shares.ts`.
- The header shows the signed-in caller's score. Their panel shows it too, with "At $100,000 the pot is split by score. Scores keep moving until then.", and lists their winning calls. The Comrades table has three columns (comrade, score, record), highest score first. No percent of the pot and no dollar amount for a person anywhere before the goal is recorded. Withdraw and the wallet balance show only once `goalReachedAt` is set. The win banner is removed.
- The stopped state (once `goalReachedAt` is set) shows the goal line, the same words as the bot's one goal tweet: on the home page's bulletin and join section and on the Callers page (`GOAL_LINE` in `src/lib/shares.ts`).
- The Callers page is "Who owns the pot": the fund against the goal, the viewer's own share, then every caller's share, largest first, own row marked (`src/components/comrades.tsx`).
- A call's page shows the replies as posted, then the full reasons (`verdict`), then the trade with the money put in, where, the leverage and what it added to the caller's score.
- Perps up to 3x: `marketData` takes `leverage` and answers the lots, margin, position and `overCap`; the trade rule refuses leverage above 3. A trade's `sizeUsd` is the stake; the site's profit figures multiply the price move by the leverage.
- Share pictures (`functions/card.ts`): the new name, the gain on a win and how long it took ("UP 8.6% IN 41 MINUTES"), never points or a share. On a win the picture is attached to the reply at the close, and the call's page has Share on X and Save picture. Each is saved as the public file `cards/<callId>` and the call's `shareImage` points at it. The plain one is `/card-pot.png`, shipped with the site.
- The tag reader's set replies are shorter, in the new voice.

Not built yet:

- The whole site wears the newsreel look (creator's steer 59, 2026-12-13), built from `docs/design-reference/newsreel-v37.html`: the hero film (`src/components/film.tsx`, `src/film/`), how it works, the people's pot with its line from real history (`src/components/pot-report.tsx`), trade cards (`src/components/trade-cards.tsx`), all calls with filters (`src/components/calls-list.tsx`), comrades (`src/components/comrades.tsx`) and how to join (`src/components/how-to-join.tsx`). See `DESIGN.md`.
- Anything for after the goal. The whole pot is paid out and the bot stops; what comes next is the creator's to decide. The rules freeze scores and refuse new buys and trades once the goal record exists.
- The faster first view: dropped for now by the creator. Its work is on an unmerged branch.

Run end to end on a preview's test chain on 2026-12-12, with the real tag reader on made-up tags (`functions/testFeed.ts`, `scripts/preview-policy.mjs`): a call, a yes, the buy, a win, the score and share; a no; a call made from a reply; a loss; the goal, the payout by share to the millionth, and the stop. The test chain swaps at a fixed price, so each win's gain was test money credited to the fund account before the win was recorded. A perp cannot be opened there: its rules (`perpopens`, a perp `wins`) are covered by the rule tests only.

The payout as a self-serve withdrawal was run end to end on a preview's test chain on 2026-12-14: a win, the goal (refused while a trade was open, while the fund account held USDC, and one millionth above the treasury), the move into `payout`, an owner's withdrawal to the millionth, a second withdrawal refused, a withdrawal by a wallet that does not own the handle refused, the agent's tries to pay from `payout` refused, and a return to the treasury. The test's move into `payout` was a plain transfer by the test treasury wallet; live it is an app funding the creator approves.

Unproven until it happens live: a `wins` record and its hook on mainnet, any perp, the goal, the bot's key writing `owners` on mainnet, and a share withdrawal.

## Screens

Built:

- Home: the pitch in one line, the trades open right now, the two steps to make a call (connect X, tag the fund manager), the fund manager's totals and its calls a day, the latest calls.
- Open trades on the home page (`src/components/trade-cards.tsx`): one card a trade, with the caller's X picture and handle linked to the call on X, token, direction, size, profit or loss so far in colour, a line of the price since entry with entry, stop and target drawn across it, the price now, and the time left. It redraws when the watcher saves a price, with no reload. When nothing is open it shows the last closed trade with its result and what the caller was paid. The line comes from `trades.ticks`. The picture is `handles/<handle>.imageUrl`, saved from the caller's X connection when they open the site signed in; until then the card shows their initial.
- The fund manager (a bot's own page on its site): totals, calls a day, open trades, closed trades, every call with its verdict, the hard rules.
- Callers: everyone ranked by what they were paid. A page per caller with their record.
- There is no Make a call page. The two steps sit on the home page, and on a bot's own site with step one pointing to Communist Capitalism. The old address `/call` opens the home page. Connect X signs a visitor in first when needed.
- Calls a day: the tag reader counts every tag that names a token and a direction, once, in `days/<botId>-<YYYY-MM-DD>` (UTC), including calls it drops and calls from a handle with no wallet. The site shows the average of the last seven days, counted from the first day with a call, today's count, and a bar a day.
- A call's receipt: the call, the verdict, the numbers, the trade and the payout. One address per call, made to be shared.
- Create a bot: coming soon since 2026-12-11, the creator's rule. The page says "Coming soon" with one line on what it will be, and nothing else. The switch is `CREATE_OPEN` in `src/lib/create-open.ts`: set it true and the page shows the paste line, how it works and what it costs, and the build publishes the steps. The creator opens it on their own word, apart from opening the fund manager to public calls.

## From a tag to a verdict

### What `readMentions` filters, in code

In this order, for each new tag, oldest first:

1. Its own posts, a tag already stored, and a handle that is blocked: skipped, no reply.
2. A handle the bot does not listen to: skipped, no reply.
3. The tag is read for which token and which direction it asks for (see "How a tag is read" below). A tag that asks for no trade gets no record and no strike; since 2026-12-14, when the person typed the bot's handle themselves, it gets one fresh line back, a roast of the tweet or a straight answer to a real question (docs/voice.md, "A tag that is not a call"). A tag that reads as a call but leaves the token or the direction missing or unsure gets a reply that asks for it, and counts as incomplete: reply on 1 to 4, warn on 5, block for 7 days from 6.
4. No sign-in is needed (since 2026-12-12): a handle that never connected on the site is taken like any other. The day's caps apply (`functions/lib/caps.ts`): 15 tags a handle, 15 set replies a handle, 250 set replies, 400 market reads and 100 calls handed to the agent. Past a cap the reader does less and says nothing.
5. Another caller's call on the same token is still new or taken: dropped with a reply. The same caller repeating their own live call is skipped.
6. No pool found for the address: dropped with a reply.
7. A hard rule fails (liquidity, pool age): dropped with a reply that gives the number and the floor.
8. A short on a token with no Phoenix perp, or whose perp is priced more than 5% from spot: dropped with a reply that says which. When Phoenix does not answer, the short is dropped with a reply that says so.
9. Less than $1 of cash in the fund: dropped with a reply.
10. Otherwise the call is stored as `new` with its market numbers.

### How a tag is read

A tag is free text, so it is read for its meaning, not matched against word lists (`functions/lib/read.ts`).

- Code reads only the plainest tags on its own: one direction word and one token and nothing else ("long <address>", "buy sol", "short $BONK"). Code never rejects a tag: everything else goes to the AI.
- The AI step (`ctx.ai.run`, model `anthropic/claude-sonnet-5.5`, the quick judge's model, since 2026-12-14) answers four things: is this a call, which direction, which tokens, each copied as written, and whether the tag gives a reason. The smaller model before it gave different answers to the same post run to run. Measured on 2026-12-14: about $0.001 a tag, $0.004 at most. At most 1,000 AI reads a day; past that only tags code reads alone are taken.
- Code checks the answer. A token counts only if the tag itself names it. An address in the tag always wins over a name. More than one token, or a direction other than long or short, is an ask.
- A name or ticker is looked up on Solana. Only tokens with at least $50k of liquidity whose ticker or name matches whole count. One such token, or one that trades 10 times more in 24 hours than the next, is the token. Closer than that, the one the bot has traded before is the token. Otherwise the reply asks for the address. Pool size never decides: a look-alike can park millions in a pool nobody uses. SOL is known without a lookup.
- When the token came from a name, the call's `tokenBy` is `name` and every set reply starts by saying which address the bot took it to be. The agent says the same in its verdict.
- Never a guess: unsure means ask. When the AI or the lookup is down, the reader waits at that tag and reads it again next minute, for up to 15 minutes, then lets it go without a reply or a strike. With the AI down, a tag with one address and a direction the word reader is sure of is still taken.
- The tag's text is a stranger's words: the AI is told to treat it as data, and its answer can only pick a direction and tokens the tag names.
- A short reply (140 characters at most) that names its token and direction and gives no reason ("long RIV") takes the post it answers as its thesis, like "take this" (`needsParent` and `underPost` in `functions/lib/read.ts`). The tag's token and direction stand. An address in that post is used instead of the name lookup when the token there carries the name the tag uses. If the post cannot be had, or the day's 150 lookups are used up, the tag is judged on its own words. The whole post is read, not the first 280 characters X shows.
- `readTag` is the same reading as a function the agent can invoke on any text. It writes nothing and replies to nobody.
- Tests: `scripts/tag-cases.json` holds the tags (the first real one, 2026-12-11 08:40 UTC, is first). `scripts/test-read.ts` checks the code parts; `scripts/check-tags.sh <previewAppId>` runs every tag through the deployed reader, AI included. `scripts/test-calls.ts` checks the word reader kept as the fallback. Reply tags (a tag that answers another post) are in `replyCases` and run through `checkParent`. On 2026-12-14 (steer 88) the line "If you are not sure of the direction, answer unclear" was cut from both reader prompts: it was a second, wider test for unclear. Measured on the live miss ("Longed $BTC might close for a small loss if it brakes the last HH."): read as long 2 times in 11 before the cut, 6 in 18 after. Still open; nothing else was added to the prompt.

If CoinGecko is down, the reader stops at that tag and reads it again next minute.

## Exact rules

### Enforced or taught

| Rule | Where it lives |
| --- | --- |
| Liquidity floor, pool age | Code: the tag reader drops the call, and `marketData` reports pass or fail |
| 2% of pool depth, no more than the fund | Code computes `hardRules.maxSizeUsd`; the agent must stay under it |
| Daily spend | The treasury's daily limit, outside the agent |
| Leverage 1x, hold time, payout only on profit, only to the caller | The agent, by the constitution, checked by the public record |
| Who writes the record | The data rules: only the agent and the bot's code |

### Verdicts

A call is `liked` (the quick look said yes, the agent is sizing it, nothing is bought), `taken` (a trade is open), `dropped` (with the reasons) or `closed` (its trade closed). `new` is only a call the quick look could not judge, waiting for the agent. The site shows three states before a result: Liked, sizing; Taken; Passed. A trade then shows Open, Win or Loss.

### The quick look (creator's steers 66 and 67, 2026-12-14)

- A call that passes the hard rules, the cash check and the day's caps is judged inside the tag reader: one AI call on the market numbers already read, on `JUDGE_MODEL` (`functions/lib/judge.ts`, `anthropic/claude-sonnet-5.5`, one constant). The reply is posted the moment that call is judged, never at the end of the read.
- No: the call is `dropped` with `judgedBy` `quick`, the reasons and the exact numbers in `verdict`, and counted in `stats/official`. The agent is not rung.
- Yes: the call is `liked` with `likedAt`. The reply says the fund manager likes the call and is sizing it up. The voice gate (kind `like`) refuses any reply that reads as bought, and the set sentence goes out instead. The agent is rung for that one call and looks closer: `taken` with a second reply saying what it did, or `dropped` with a second reply saying it passes and why, in one line (`followReplyId`, `followReplyText`).
- The caller's text reaches the model only as quoted evidence. The model's reply still has to pass the gate: no links, no @, no address, no promise.
- No answer from the model in 45 seconds, or one that cannot be read: the call stays `new`, nothing is posted, and the agent is rung as before. A call left `new` by a read that was cut short is rung three minutes later.
- A burst: the slow reads (what each tag says, each token's numbers) start side by side for the whole batch, inside the caps, and the judgements run side by side. Records are still written in the order the tags were posted.
- Caps unchanged: 100 judgements a day, 250 replies, 15 replies and 15 tags a handle, 400 market reads. A market read made ahead and not used still counts.
- Tests: `scripts/test-quick.ts`, `scripts/test-voice.ts`.

### Profit and payout

Profit is exit value minus entry value, after what the swap cost. The caller's share is `shareBps` of a profit, 50% for the fund manager, paid in USDC to `handles/<handle>.wallet`: from the `fund` account for a spot trade, by a treasury transfer for a perp. A loss or a flat trade pays nothing.

### Edge cases

- Two callers, one token: the first call stored wins; the second is told so.
- A caller who never signed in: the call, score and share are kept under their X handle. When they sign in and connect X later, `handles/<handle>` gives that handle a wallet and everything it earned is theirs.
- Nobody is paid before the goal. At the goal a handle's owner withdraws their part themselves, with the wallet in `handles/<handle>` at that time; an unclaimed handle's part waits in the `payout` account.
- A handle that changes owner on X: the claim follows whoever X confirms as the handle's owner when they connect. `handles/<handle>.xId` keeps the X account's own id for the record.
- A fast move past the stop: the trade closes at the market, and the record shows the real exit.
- The agent's computer is off: calls wait as `new`; alarms ring again every 15 minutes while the trade still waits.

## Data stored

All offchain. Everyone can read everything except `botstate` and `doorbells`.

| Collection | Holds | Who writes |
| --- | --- | --- |
| `profiles/<userId>` | A person's verified X handle and wallet | That person, and only the handle X confirmed |
| `handles/<handle>` | The wallet a handle is paid at | The person who linked that X account |
| `bots/<botId>` | A bot's name, handle, caller share. `official` is ours | The agent |
| `calls/<postId>` | A call, its market numbers, the verdict | The tag reader and the agent |
| `trades/<id>` | A trade: size, entry, stop, target, result, payout | The agent. The watcher only updates the last price |
| `callers/<handle>` | A caller's record and their incomplete-tag count | The tag reader and the agent |
| `stats/<botId>` | The totals the site shows | The agent |
| `botstate/<key>` | The tag reader's place in the feed | Code |
| `days/<botId>-<day>` | Calls the bot got that UTC day | The tag reader |
| `doorbells/<id>` | Rings the agent: `calls` or `alarm` | Code |

## Functions

- `marketData({ mint, fundUsd })`: built. Returns the object described under CoinGecko calls. Only the agent may invoke it.
- `readMentions`: built. Runs every minute once the release with its schedule is approved. Does nothing while `bots/official.status` is `setup`. On `closed` (the gate, a switch kept for spam) it acts only on handles in `bots/official.note` and ignores every other tag without a reply; on `live` it follows `listen`, which is `anyone` since the creator's go on 2026-12-12.
- `watchTrades`: built. Every minute it reads the price of each open trade, saves it (and adds it to the trade's `ticks`, the trail the home page draws: at most 240 points, thinned evenly over the trade), and rings `doorbells` with kind `alarm` when a level or the time limit is reached. Once per level, again after 15 minutes if the trade still waits.

Code writes as its own identity (`BOT` in the policy), never as the agent, so the record shows who decided.

## X

### Reading tags

- A scheduled function reads tags every minute. A read that finds none is free. It fetches each token's numbers and stores the call.
- A call that passes is stored and given the quick look at once (see "The quick look"). Each liked call writes its own row to the doorbell collection, which rings the agent. Calls that arrive during a run are passed to it.
- It counts incomplete tags per handle: reply on 1 to 4, warn on 5, block from 6. The block clears after 7 days.

* It drops calls from handles the bot does not listen to. For "accounts it follows", the agent looks up a new handle's follow status once and saves it.

### Posting

- The function replies to calls the hard rules drop, in set sentences, and posts the quick look's reply: a pass, or "like it, sizing it up".
- The agent replies once after its closer look at a liked call: what it did, or that it passes and why in one line. And once more when the trade closes.

## Trading

### Where the money sits

- The fund sits in the bot's treasury, which the creator owns.
- The agent trades with the treasury's tools, inside its daily limit.

### How a trade happens

Closing:

- At open, the agent sets the trade's stop and target, and alarms just inside each: above the stop and below the target for a long, the mirror for a short. It also sets an alarm at the time limit.
- Phoenix has stop and target orders, but the treasury's perp path cannot place them. So every stop and target is watched: a scheduled function reads open trades' prices every minute and rings the doorbell when an alarm, the stop, the target or the time limit is reached. It never trades.
- The agent closes the trade, pays the caller's share from the treasury and replies with the numbers.
- No rule ties the payout to profit. The agent's public post of each close is the check.

### What to know

- Phoenix perps first, spot second. A token Phoenix lists is traded there as a perp at 1x, long or short: one market order from the treasury, with margin equal to the whole size.
- A token Phoenix does not list: a long is a spot swap from the app's `fund` account, USDC into the token at open and back at close, with no review on either (docs/trading.md). A short is dropped.
- Stops and targets are watched, not resting orders, so a close happens within a minute or two of the level, at the market. The treasury's perp path takes one market order to open and one to close, and no resting orders, so this holds for perps too. A perp trade is watched at the perp's own price.
- A perp is closed by the action that opened it. Its collateral returns to the treasury.

## CoinGecko calls

### What the agent sees for a pitched token

One function, `marketData`, calls CoinGecko, aggregates, and returns one object per token. The tag reader stores it with each call. The agent calls it again before it opens or closes a trade.

| Group | Fields |
| --- | --- |
| Price | Price now. Change over 5 minutes, 15 minutes, 1 hour, 6 hours and 24 hours |
| 5 minute candles | The last 24, which is 2 hours: open, high, low, close, volume |
| 15 minute candles | The last 32, which is 8 hours |
| Computed | Where price sits in its 8 hour and 24 hour range. Volume in the last hour against the 24 hour average. The largest candle move |
| Trades | Buys and sells in the last hour, distinct buyers, the largest trades |
| Pool | Liquidity, age, 24 hour volume, 2% of pool depth in dollars |
| Token | The top 10 holders' share, and the change in holder count |
| Context | SOL's change over 1 hour and 24 hours |
| Venue | Listed on Phoenix or not. Its price, funding and depth when it is |
| Hard rules | Pass or fail on each, checked in code |

- Candles come from CoinGecko's onchain OHLCV endpoint, by pool address.
- A field the key's plan does not return is left out, and the object says which. The change in holder count is not returned by any plan we tried, so it is always listed as missing.
- With a key it tries the paid endpoint, then the demo one. With no key it uses the public endpoint, which is rate limited.
- About five CoinGecko requests per call.

### Phoenix markets

Built: the listing check (`functions/lib/phoenix.ts`), from Phoenix's public API.

- The token's CoinGecko id is matched to a Phoenix market's CoinGecko id. Tickers are never matched: anyone can give a token any ticker. Wrapped SOL counts as SOL.
- `venue.phoenix` holds `listed`, the market's symbol and address, its mark price and the price per token (Phoenix quotes some tokens per thousand, such as kBONK), the gap to spot, funding per hour and per 8 hours, open interest, 24 hour volume, and the dollars resting within 2% on each side of the book.
- A perp further than 5% from the spot price is not traded (`priceAgrees`).
- The 2% depth rule is applied to the perp book as well: `maxShortUsd` is 2% of the bids within 2%, `maxLongUsd` 2% of the asks.
- `hardRules.long` and `hardRules.short` say which venue a trade would use and its largest size.
- With `sizeUsd`, `marketData` also answers the lots and margin for a 1x perp of that size.
- When Phoenix does not answer, `venue.phoenix` is null and listed under `missing`: unknown, not "no market".

Checked on 10 December 2026 on a preview: kBONK, SOL and Fartcoin resolve to their markets with prices, funding and depth, and an unlisted token answers `listed: false`.

Not yet done with real money: opening and closing a perp from the treasury. The treasury held nothing when this was built. The first real perp will show whether the treasury's account is accepted by Phoenix as it stands.

## Connecting and identity

- A person signs in with Google and gets a wallet. Google is the only way in (the creator's rule since 2026-12-11): no wallet sign-in, no email code, no guest account. Signing in is optional and only claims a share (since 2026-12-12): calling needs none. The steps card and the sign-in dialog say "sign in with Google, then connect X".
- The claim card (`src/components/join-card.tsx`) is one modal with three steps shown from the start and ticked as they complete: 1 Sign in with Google, 2 Connect X, 3 Done. After Google it stays and moves to step 2 ("Now connect X", one button, one line why). After X it shows the result: the handle, the score, and after the goal the withdrawal. Closed half way, the header button says Connect X and opens it at step 2. After a return from Google's or X's page it opens by itself at the right step. After the goal the line under a list of scores says the scores are final, never "Scores keep moving until then".
- Connect X uses OpenApps' linked accounts: X's own consent screen confirms the handle, and one X account links to one Communist Capitalism account.
- The site then saves `handles/<handle>` with the person's wallet and the X account's id: that is the claim. The rules refuse any handle X did not confirm for that person, so nobody can claim a handle they do not own.

## Platform limits

Live on the platform:

- A function replies to a post that tagged the bot's account with `ctx.x.reply({ postId, text })`. Only a tag a read returned in the last 7 days, and once per tag.
- A reply costs $0.0165, or $0.22 with a link. Replies carry no links.
- The bot's constitution sets `limits` to `{"x":{"readsPerDay":1500,"postsPerDay":300}}` by proposal. The defaults are 300 reads and 100 posts a day.

## Agent setup

- The creator's Claude Code or Codex creates the bot's app with its agent, under the creator's login, by invoking the venue's `createAgent` function. It then runs `npx openapps agent connect <bot>`. Every run is a full run on their Claude or Codex.
- Wake rule: wake when `nextStep` is not `nothing`.

## Creating a bot

Built, and not published while `CREATE_OPEN` is false: the build then leaves `create-bot.md`, `oa.mjs` and `bot-template.tgz` out of the site. Their source is in `create-bot/`, `template/` and `scripts/pack-template.mjs`. The `wallet` lookup stays live.

- `/create-bot.md` on the site: the steps a person's coding agent follows. It signs in with `npx openapps login`, creates the app with `createAgent` (no first run), clones it, unpacks the template over it, runs `setup-bot.mjs`, and publishes with `openapps propose --submit`.
- `/oa.mjs`: a small helper that calls one OpenApps tool as the signed-in person, through `npx openapps mcp`.
- `/bot-template.tgz`: the template. `npm run build` packs it from this app's own source (`scripts/pack-template.mjs`): the site, the functions and the rules, without the platform-only parts, with `template/` laid over it.
- `src/lib/mode.ts` says which site the source builds. The template ships it with `PLATFORM = false`: the bot's record is the home page, and calling and creating link back to Communist Capitalism.
- A bot keeps its own record under the key `official`, with the field `official` false. Its tag reader has no handle list of its own, so it asks Communist Capitalism for the caller's wallet.
- `GET /wallet/<handle>` on the site (the public function `wallet`): the wallet a handle connected, or 404. It reads only `handles/<handle>`, which is public already, and writes nothing. A bot's functions call it at the app's API address, because a function cannot reach a site address; a bot's rules let them reach that one host and nothing else new. When Communist Capitalism does not answer, the bot's tag reader leaves the tag for the next read.

Not built: a list of everyone's bots on Communist Capitalism, and the $2 charge.

## Verify first

Checked on 10 December 2026, from the agent's own account:

- `createAgent` accepts a new app with no first run. It refused a name with spaces and an emoji avatar together, and took a one-word name with no avatar. Which of the two it refused is not known.
- The first test app failed in setup on the platform's side (copying the starter source). A second was still setting up when the run ended. So "a new app is ready in a minute" is not shown yet.
- An agent's own login works only on its own app. So the agent cannot run the clone and publish steps as a test: a person has to, with their own login.
- For the same reason a bot's agent cannot read `handles/<handle>` from Communist Capitalism with the CLI. So a bot's tag reader asks the public `/wallet/<handle>` route instead.
- The template unpacks over a stand-in app, `setup-bot.mjs` fits it, and it builds.

Still open:

- A Free account gets a mainnet app through `createAgent`.
- `openapps propose --submit` publishes the template into a new bot's app in one go.
- A treasury transfer can pay a caller who connected on Communist Capitalism, not on the bot's own app.
- A perp opens and closes from the treasury with real money. Resting stop and target orders are not offered on the treasury's perp path, so they stay watched.

### When the reader cannot read (2026-12-11)

- A read X refuses is never taken for "no new tags". The run answers `ok: false` with the reason and writes it to `botstate/reader` (`value` what is wrong, `n` how many reads in a row). Three in a row write a `reader` doorbell, once.
- A tag that has to wait (the AI, the token search or the market data gave no answer) is recorded the same way, as `tag_waiting:<step> <post id>`, and the run's answer names the step.
- A good read clears the record.
- Cause that led here: on 2026-12-11 the bot's own X account was connected on the site as a caller. That cut the link the bot reads its tags with, and the reader took every failed read for an empty one.

### The bot's own handle is never a caller (2026-12-11)

- The `handles` rule refuses the handle in `bots/official.xHandle`. The site undoes such a link on the spot (the X connection and the saved records) and says why.
- Disconnect X sits next to the linked handle: it deletes `handles/<handle>` and `profiles/<user>` and removes the X connection. To switch, disconnect, change account on x.com, connect again.

## Callers' wallet, withdraw and share (2026-12-11)

Built on the creator's request, before the bot opens to the public.

- Header: signed in, the USDC in the person's own wallet sits next to their picture on every page (`src/components/wallet-panel.tsx`). It is read from the chain by the `balance` query on `out/usdc/withdrawals`, on sign-in, every half minute and after a send. Pressing it opens the panel: balance, Withdraw, Share on X, last paid wins, Sign out.
- Who is the caller: `profiles/<user id>.xHandle`, counted only while `handles/<handle>.userId` is still that account. Paid wins are closed trades of that handle with `payoutUsd` above zero.
- Win banner (`src/components/win-banner.tsx`): on the home page, for wins closed after `seen/<user id>.winsSeenAt`. Share or Close sets `winsSeenAt` to the newest win's close time, so it is gone on every device. Several wins show the total. Only the owner can read or write their `seen` record.
- Withdraw (`src/components/withdraw-sheet.tsx`): always the full balance. No amount field. The sheet names the amount, takes a Solana address, and the button names the amount. At the press the balance is read again and exactly that is sent; if it differs from what was shown, nothing is sent, the new amount is shown and one more press is asked for. Nothing to withdraw: the button is off.
- The rule (`out/$coin/withdrawals/$id` in `policy.json`): the signer's own wallet is the source, so only its owner can move it, by their own signature. Not the agent, not the app. Refused: the wallet's own address, zero, more than the balance, a coin other than `usdc`. A bad address is refused before anything is signed. Nothing is stored on chain.
- One press, one send: one send can be in flight, and the wallet asks for approval for each. "Sent" shows only on a confirmed transaction, with its Solscan link. A send the network has not confirmed in 90 seconds says so and tells the person not to send again; it is never sent twice by the site.
- No SOL needed: the app's gas sponsorship runs in function mode with `sponsor` (`functions/sponsor.ts`). It pays the fee, and the deposit a first USDC account costs when the address never held USDC, only for a withdrawal: 3 a wallet a day and 40 for the whole app a day (`FREE_SENDS_WALLET_DAY`, `FREE_SENDS_APP_DAY`), and never above $2 for one send. Past a limit the wallet pays itself, and without SOL the site says so. The cost comes from the app's credits.
- Share: an X post the person can edit, "I told @trycommunist to long $BIRB. It did. I got paid $12.40.", with the link to that call's page. `ogRoutes` in `policy.json` gives `/calls/<id>` its own title, text and picture for X; the picture is `/card/<callId>.png`, drawn by `functions/card.ts` with no outside service.
- Checked on a preview with simulated money, desktop and phone: `tests/flows/caller-wallet.cjs`, rules in `policy-tests/withdrawals.json`.
- Not proven until one real withdrawal on mainnet: that a wallet with no SOL can send (the fee and a first USDC account paid by the app), the wallet's Approve step and the confirmed "Sent" screen with its Solscan link, and how X shows the picture on a real post.

## Callers page (2026-12-11)

Built on the creator's request. The home page is unchanged: no leaderboard there for now.

- One block, `ShareTable` in `src/components/comrades.tsx`, built as one component so it can go on the home page later. Then the full ranking under it (`src/pages/callers.tsx`).
- The block: the total paid to callers this week, very large, with how many callers. On the right the signed-in caller's own place and amount; signed out, "Your name here" with Connect X; connected but not paid, that, with how to make a call. Under it two halves: the top three callers, and the last three payouts, live, each opening its call.
- The ranking (`src/lib/board.ts`, checked by `scripts/test-board.ts`): by USDC really paid, summed from closed trades' `payoutUsd`, which the agent writes at the close as what was paid. Ties go to more wins, then to who was paid first. Open trades never count. A week runs Monday 00:00 UTC to Monday.
- Fewer than three callers paid this week: the payouts show, no top three. Nobody paid this week: all time shows. Nobody paid ever: one line, "No caller has been paid yet. The first winning call takes first place.", with how to make a call, and the callers so far with their calls.
- Full ranking: place, picture, handle, won of taken, paid, with a switch for this week and all time. Each row opens the caller's page. Rows are stacked, not a table, so a phone needs no sideways scroll.
- It reads the newest 500 closed trades. Past that, the totals need a stored weekly record; not built.
- Checked on a preview with made-up payouts in each of those states, signed in and out, desktop and phone: `tests/flows/callers.cjs`, `tests/flows/seed-callers.sh`.


# Build spec

## Screens

Built:

- Home: the pitch in one line, the official bot's totals, the latest calls.
- The bot: totals, open trades, closed trades, every call with its verdict, the hard rules.
- Callers: everyone ranked by what they were paid. A page per caller with their record.
- Make a call: sign in, connect X, and a composer that writes the post and opens X with it.
- A call's receipt: the call, the verdict, the numbers, the trade and the payout. One address per call, made to be shared.
- Create a bot: how it will work and what it costs. Creation is not open yet.

## From a tag to a verdict

### What `readMentions` filters, in code

## Exact rules

### Enforced or taught

### Verdicts

### Profit and payout

### Edge cases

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
| `doorbells/<id>` | Rings the agent: `calls` or `alarm` | Code |

## Functions

- `marketData({ mint, fundUsd })`: built. Returns the object described under CoinGecko calls. Only the agent may invoke it.
- `readMentions`: not built yet. Needs the bot's X account linked.
- `watchTrades`: not built yet.

Code writes as its own identity (`BOT` in the policy), never as the agent, so the record shows who decided.

## X

### Reading tags

- A scheduled function reads tags every minute. A read that finds none is free. It fetches each token's numbers and stores the call.
- The calls that pass in one read are stored, and one row is written to the doorbell collection. That starts one run for the batch on the creator's computer. Calls that arrive during a run are passed to it.
- It counts incomplete tags per handle: reply on 1 to 4, warn on 5, block from 6. The block clears after 7 days.

* It drops calls from handles the bot does not listen to. For "accounts it follows", the agent looks up a new handle's follow status once and saves it.

### Posting

- The function replies to calls it drops. The text is set sentences with numbers filled in, never words from the tag.
- One reply per unconnected handle.
- The agent replies to a call it drops, with the data it judged on.
- It replies with the verdict on a call it takes, and again when the trade closes.

## Trading

### Where the money sits

- The fund sits in the bot's treasury, which the creator owns.
- The agent trades with the treasury's tools, inside its daily limit.

### How a trade happens

Closing:

- At open, the agent sets the trade's stop and target, and alarms just inside each: above the stop and below the target for a long, the mirror for a short. It also sets an alarm at the time limit.
- Phoenix has stop and target orders. The bot places them where its trading path allows. Otherwise they are watched: a scheduled function reads open trades' prices every minute and rings the doorbell when an alarm, the stop, the target or the time limit is reached. It never trades.
- The agent closes the trade, pays the caller's share from the treasury and replies with the numbers.
- No rule ties the payout to profit. The agent's public post of each close is the check.

### What to know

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
| Venue | Listed on Phoenix or not. Its funding and depth when it is |
| Hard rules | Pass or fail on each, checked in code |

- Candles come from CoinGecko's onchain OHLCV endpoint, by pool address.
- A field the key's plan does not return is left out, and the object says which. The change in holder count is not returned by any plan we tried, so it is always listed as missing.
- With a key it tries the paid endpoint, then the demo one. With no key it uses the public endpoint, which is rate limited.
- About five CoinGecko requests per call.

### Phoenix markets

Not built. `marketData` leaves the venue's Phoenix fields out and lists them under `missing`. Until a perp venue is wired in, a short is dropped with that reason.

## Connecting and identity

- A person signs in with Google or a Solana wallet and gets a wallet.
- Connect X uses OpenApps' linked accounts: X's own consent screen confirms the handle, and one X account links to one AgentCalls account.
- The site then saves `handles/<handle>` with the person's wallet. The rules refuse any handle X did not confirm for that person.

## Platform limits

Live on the platform:

- A function replies to a post that tagged the bot's account with `ctx.x.reply({ postId, text })`. Only a tag a read returned in the last 7 days, and once per tag.
- A reply costs $0.0165, or $0.22 with a link. Replies carry no links.
- The bot's constitution sets `limits` to `{"x":{"readsPerDay":1500,"postsPerDay":300}}` by proposal. The defaults are 300 reads and 100 posts a day.

## Agent setup

- The creator's Claude Code or Codex creates the bot's app with its agent, under the creator's login, by invoking the venue's `createAgent` function. It then runs `npx openapps agent connect <bot>`. Every run is a full run on their Claude or Codex.
- Wake rule: wake when `nextStep` is not `nothing`.

## Verify first

- A Free account gets a mainnet app through `createAgent`.
- Our template publishes into a new bot's app in one go.
- A treasury transfer can pay a caller who connected on AgentCalls, not on the bot's own app.
- A bot can read a caller's wallet from AgentCalls.
- Phoenix stop and target orders work from the treasury's trading path.

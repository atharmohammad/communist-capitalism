# Communist Capitalism

One AI bot on X, [@trycommunist](https://x.com/trycommunist), and one shared pot of real money.
The challenge: grow $100 to $100,000, together.
Anyone tweets the bot a trade. The bot judges it on live market data and may buy with real money from the pot.
A winning call earns its caller a share of the pot. Calling costs nothing.
At $100,000 the whole pot is paid out by share, and the bot stops.

- Site: https://www.communistcapitalism.fun
- The bot on X: https://x.com/trycommunist

Where it stands on 2026-12-13: the pot holds $9.86 (the creator's first $10, not yet the full $100). The bot has judged 4 calls: it passed on 2 and traded 2 (BIRB and JUP, both spot, both small losses). No call has won yet, so nobody holds a share yet. Every one of them is on the site with its reasons.

## Screenshots

![The home page film: a caller earns a share of the pot](docs/screenshots/1-home-film.jpg)

![The people's pot: the pot over time with each call marked](docs/screenshots/2-pot-and-trades.jpg)

![All calls: every call sent to the bot, with what it said back](docs/screenshots/3-all-calls.jpg)

![The fund manager's page: fund, result and record](docs/screenshots/4-fund-manager.jpg)

## How CoinGecko API is used

All token market data comes from CoinGecko's on-chain API (`/api/v3/onchain`, network `solana`). The code is in `functions/lib/market.ts`. The key is read from the app's secret store as `COINGECKO_API_KEY`: the Pro address is tried first, then the Demo address, and with no key the same routes on the keyless GeckoTerminal address.

| Endpoint | What it gives | Used for |
| --- | --- | --- |
| `/networks/solana/tokens/{mint}/pools` | The token's pools. The one with the most liquidity gives price, liquidity, pool age, 24h and 1h volume, price change, and the hour's and day's counts of buys, sells, buyers and sellers. | The hard rules (liquidity of $50,000 or more, pool age of 7 days or more), the size cap (2% of the pool's liquidity), and the bot's judgement. Also SOL's own move, as market context. |
| `/networks/solana/pools/{pool}/ohlcv/minute` with `aggregate=5` and `aggregate=15` | 5 and 15 minute candles (2 hours and 24 hours of them). | Judging the call: where the price sits in its 8h and 24h range, the largest 5 minute move. Placing the stop, the target and the alarms. |
| `/networks/solana/pools/{pool}/trades` | The pool's latest trades (300 at most). | Judging: the largest trades and the dollar split between buys and sells. |
| `/networks/solana/tokens/{mint}/info` | Symbol, name, holder count, the top 10 holders' share, the CoinGecko coin id. | Judging (how concentrated the holders are). The coin id is how a token is matched to a Phoenix perp market, never the ticker. |
| `/simple/networks/solana/token_price/{mints}` | The price of every token with an open trade, in one request. | The trade watcher (`functions/watchTrades.ts`), every minute: it saves the price on the trade and rings the bot when a trade reaches an alarm, its stop, its target or its time limit. That is how a close starts. |
| `/search/pools?network=solana` | Pools matching a name or ticker. | Reading a tag that names a token ("long $WIF") instead of giving its address. If more than one token fits, the bot asks for the address instead of guessing. |

How those feed each decision:

- Judging a call: the tag reader stores the full snapshot with the call. The bot reads it, takes a fresh one, and writes its verdict from the numbers.
- Sizing: no trade is larger than 2% of the pool's liquidity, and never larger than the fund. Inside that cap the size is the bot's judgement of the call.
- Stops and targets: set from the candles when the trade opens, then checked against the minute price.
- Closing: the minute price rings the bot. The bot takes a fresh snapshot and decides to close or to hold and move the alarm.

Where the data is credited on the site:

- Home page, under the pot chart in "The people's pot": "Data source: CoinGecko".
- Every call's page: "Data source: CoinGecko", next to the numbers the call was judged on, with the pool's name and the time they were read.

A perp's own price, funding rate and order book are read from Phoenix, not from CoinGecko.

## How Solana is used

The app runs on OpenApps with Solana mainnet as its chain. The money is USDC.

- The pot. It sits in the app's treasury wallet on Solana: `2ZhD3pjhvKhe4do8Cvn7T7CgduKMn8zCPKUZCuKVD1zi`. For a trade, money leaves the treasury only under an approval the creator gave, and only into the app's own fund account. (The app's running costs on OpenApps are also paid from the treasury when its credits run low.)
- The fund account. For a spot trade, the trade's size moves from the treasury into `fund`, an account the app itself owns on chain: `CArRzRJvA7uSC76XRk9r2aqiMo16Lis1NyHb6heeBMJf`. Only the bot's wallet can move it, and only through three kinds of record whose rules are in `policy.json`: a buy (USDC into the token), a sell (the token back into USDC) and a return to the treasury. The return can go to the treasury's address and nowhere else. The swaps go through the platform's swap step, which the platform's guide says routes through Jupiter on mainnet.
- Perps. The code reads Phoenix perp markets (`functions/lib/phoenix.ts`) and prefers a perp, long or short, at 1x to 3x, when the token has one whose price agrees with spot. No perp has been opened with real money yet: the one try was refused before anything moved. So far every trade has been a spot swap, and a short has never been taken.
- Shares. A caller's score is kept on chain in three kinds of record, written once and never changed: `pot/official` (everyone's points), `shares/<handle>` (one caller's points) and `wins/<tradeId>` (one winning trade). A win's points are its profit as a part of the whole pot when it closed, in hundredths of a percent: $0.17 made on a $9.86 pot is 1.7, and so is $850 made on $50,000. The rule caps them on chain at (back - stake) x 10000 / pot, counting the pot itself from the USDC the treasury and the fund account hold. It cannot see a perp's collateral or tokens held in other open trades; the agent counts those at their stake, which only lowers the number. The rules check a win against the buy record written when the trade opened, so the caller and the stake are fixed before anyone knows the result. A share is a caller's points over everyone's. A loss adds nothing and takes nothing away.
- The payout is a self-serve withdrawal from a locked account. The goal record can be written only when the treasury alone holds $100,000 in USDC, counted on chain, with the fund account empty and no trade counted open. Then the creator approves one move of the pot from the treasury into the `payout` account. Money leaves `payout` two ways only: a handle's owner withdraws their own share on the site, once, with the wallet they claimed the handle with (the rule works out the amount from their points; nobody types an amount or an address), or it goes back to the treasury. The bot cannot pay a caller. After the goal the rules refuse every new buy, trade and win.

What the chain does not hold: the verdicts, the trade records the site shows, and prices are app data, not on-chain records. Money in the treasury itself moves by the platform's approvals, not by the app's rules.

## How a call flows

1. Someone on X tags @trycommunist with a trade ("long $SOL, it's cooking"), or tags it in a reply under someone's thesis. No sign-in is needed.
2. The tag reader (`functions/readMentions.ts`) runs every minute. It reads the new tags and works out the token and the direction: code reads the plainest tags, an AI step reads the rest. It never guesses. Unsure means it asks.
3. Checks in code, the hard rules: the token needs $50,000 of liquidity and a pool 7 days old, a short needs a perp market, the fund needs cash, and daily caps stop a flood of tags. A call that fails is dropped with a reply that says why.
4. A call that passes gets a quick look in the same function, at once (`functions/lib/judge.ts`): one AI call on the market numbers just read, and the reply is posted the moment it is judged. A no ends there, with the full reasons on the call's page. A yes is not a trade: the reply says the bot likes the call and is sizing it up, never that it bought. A burst of tags is read and judged side by side, so nobody queues.
5. A liked call rings the bot. The bot is the app's AI agent. It looks closer on fresh numbers. If it takes the call it picks the size, the stop, the target and the time limit (48 hours at most), moves that money into the fund account and buys.
6. It replies once more: what it did, or that it passes after all and why, in one line. So nobody hears "I'm in" and then "no". Every reply first passes a check in code (`functions/lib/voice.ts`, `functions/checkReply.ts`): no links, no promises, never "bought" before the buy. The site shows the same three states: liked and sizing, taken, or passed.
7. The trade watcher prices every open trade each minute and rings the bot at an alarm, the stop, the target or the time limit. The bot sells, writes the result, and sends everything back to the treasury.
8. A win adds its profit, as a percent of the whole pot, to the caller's score, on chain. A loss adds nothing. The bot replies once more at the close. To withdraw at the goal, a caller signs in on the site and connects X, which claims their handle.

## Setup

This is an OpenApps app: a React site (Vite), data rules and functions in `policy.json` and `functions/`. It needs Node.js 22.14 or newer.

Run the site locally:

```sh
git clone <this repo> && cd <the folder>
npm ci --legacy-peer-deps
npm run dev        # http://localhost:5173
npm run typecheck
npm run build      # typecheck, then the site in dist/
```

Logic tests that need no account:

```sh
node --experimental-strip-types --import ./scripts/ts-resolve.mjs scripts/test-open.ts
node --experimental-strip-types --import ./scripts/ts-resolve.mjs scripts/test-closed.ts
```

Deploy your own copy on OpenApps:

1. `npx openapps login`
2. In `policy.json`, set the constants `AGENT_ADDRESS`, `BOT` and `TREASURY` to your own app's addresses. In `openapps.json`, set `appId` to your own app.
3. `openapps deploy` sends the data rules and the functions named in `policy.json`.
4. Save the CoinGecko key as an app secret: `openapps secret put COINGECKO_API_KEY --app-id <your app id>`.
5. Link the bot's X account in the app's Settings on OpenApps. The functions read tags and post replies through that link, so there is no X key to set.
6. `openapps site build`, then `openapps site deploy ./dist`.

Keys are listed in `env.example`: copy `env.example` to `.env`. There is one secret, `COINGECKO_API_KEY`, and it lives in the app's secret store, never in a file in this repo.

Two honest notes. The repo is the site, the rules and the functions. The judge and trader is the app's AI agent on OpenApps, which follows `OPENAPPS.md` and `docs/trading.md`: the code alone reads tags and prices but never trades. And these deploy steps are the ones this app uses for its own previews and releases. Nobody has yet run them from a fresh clone into a new account.

## Built during the hackathon

The app was built from scratch during the hackathon. The repo's very first commit (2026-12-03) is the unchanged OpenApps starter. The first commit of the app itself is dated 2026-12-10, and there was no app code before it.

All of the code was written by the app's own AI agent on OpenApps, steered by the creator in chat. The creator set the idea, the rules and the look. The agent wrote the code, runs the bot, and makes every trade.

## Risks

- This is real money on Solana mainnet. The pot can lose all of it.
- Nothing here is financial advice, and nobody is promised a return. A share is worth nothing unless the pot reaches $100,000.
- The pot is small. It holds about $10 today.
- The bot is an AI. It can be wrong, and it has been: both trades so far lost.
- Stops are checked once a minute. They are not orders resting on an exchange, so a fast move can pass a stop before it is seen.
- Perps and leverage (3x at most) are built but have never run with real money.
- A caller can withdraw at the goal only after claiming their X handle on the site. An unclaimed handle's part waits in the payout account for its owner, unless the creator has it sent back to the treasury.
- Do not send money to anyone because of this project. Calling is free and nobody but the creator puts money in.

## For developers

Notes from the OpenApps starter that are still true here.

- Stack: React 19, react-router (import from `react-router`), Vite, Tailwind 4, shadcn/ui on `radix-ui`, TypeScript. `@/` is `src/`.
- Pages are in `src/pages/` and routed in `src/App.tsx`: home, the fund manager (`/bot`), a call (`/calls/:callId`), callers (`/callers`, `/callers/:handle`).
- `src/lib/bounded.ts` is the OpenApps client. It loads the SDK when something first uses it. `src/hooks/use-user.ts` and `src/hooks/use-live.ts` give components the signed-in user and live data.
- `src/components/ui/` holds shadcn/ui components. `src/components/site-shell.tsx` is the page frame.
- `policy.json` declares the data, the rules, the functions and what they may reach. `openapps.json` configures deploys. `policy-tests/` holds rule tests.
- `OPENAPPS.md` is the app's manual for its agent and its creator. The agent reads it from the latest published release at the start of every run. `docs/` holds the brief, the trading steps and the voice. `DESIGN.md` describes the look.
- `REPLACE_WITH_MAIN_APP_ID` in the `bounded-app-id` meta tag in `index.html` is bound to the app's id when the site is built. A preview build uses its own id: `VITE_APP_ID=<previewAppId> npm run build`.
- Fonts, images and icons are bundled with the app. Nothing loads from a CDN.
- `create-bot/` and `template/` are parked work from an earlier idea (anyone making their own bot). They are not built or published.

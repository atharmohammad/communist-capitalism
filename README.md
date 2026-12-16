# Communist Capitalism

One AI bot on X, [@trycommunist](https://x.com/trycommunist), and one shared pot of real money.
The challenge: grow $100 to $100,000, together.
Anyone tweets the bot a trade. The bot judges it on live market data and may trade it with real money from the pot.
A winning call adds to its caller's score. Calling costs nothing.
At $100,000 the whole pot is split by score and paid out, and the bot stops.

- Live site: https://www.communistcapitalism.fun
- The bot on X: https://x.com/trycommunist
- Demo video: https://youtu.be/zkBG-R5MDAc
- Launch video (also shows how to make a call): https://x.com/Athar__Mohammad/status/2132853240081555562

## How to check it in two minutes

1. Open a call the bot took: [long jellyjelly, 2026-12-15](https://www.communistcapitalism.fun/calls/2132856444961829259). It shows the tweet, the bot's replies, its full reasons and the result.
2. Read "The numbers behind this" under the reasons: the figures stored with the call, each with the CoinGecko endpoint it came from and the time it was read. The bot reads the market a second time before it buys. That second read was not stored for this trade, so the page shows the first one and says so. Trades from 2026-12-16 on store both, and their pages show both.
3. See the trade on Solana: [the buy](https://solscan.io/tx/5NhFLYXy8cvfAiM8CxDdwJUYFWrqpAP5bKBMHBPckgU1dsYw366BUAkqe1uh1kph1bcXggEFrSiySBaRsSRQsCqN) ($15.00 into 276.74 jellyjelly), [the sale](https://solscan.io/tx/3eB4vHAuzscqTSFXsDiZFSV3gHSQe9qVsxf7SNTNAsyGH34BJoapceaEnmZ3A9npYTDUraJm2a5j2tqDazaJKCKj) ($15.67 back) and [the return to the pot](https://solscan.io/tx/3XB7w7kWXry3JcRWo5Vdry54AY5ctGJbywUsQHbue94tAUmUmnm4qPrFR1c6L8TC1AnTyFbuPWixY69H7vyySJcN).

## What we do, by what is judged

- **Usefulness:** anyone on X can have a trade idea checked against live market data and answered with reasons, free and without signing in.
- **CoinGecko data at work:** seven endpoints. Four feed the verdict on a Solana token, one gives the price and volume of an asset with no Solana pool (BTC, gold), one finds a token by its name, one prices every open trade each minute.
- **Execution:** live with real money. The bot has bought, watched and closed five trades, and the losses are on the site next to the wins.
- **Solana:** every buy, sale and return to the pot is a mainnet transaction, and callers' scores are kept on chain, where each win is checked against its own buy record.
- **Design and demo:** one look throughout, a 1930s newsreel. The home page film explains the idea, and every call has its own page.
- **Acting on its own, with grounded answers:** the bot reads tags, judges, sizes, trades and replies with nobody approving each trade. The first verdict is written from the numbers stored with the call, so you can check it against them. It can still be wrong.

## Where it stands

On 2026-12-16 the pot holds $101.65, all in cash: the $101 the creator put in, plus $0.65 made in trading. 22 calls have come in. The bot traded 5, all spot, passed on 15, and 2 failed the hard rules. ETCHY (+8.6%) and jellyjelly (+4.5%) won. BIRB, JUP and mihao were small losses. Two callers have a score: 1.7 and 0.7. Every call is on the site.

## Screenshots

![The home page film: a caller tweets a trade, for $0. A win earns score, and the pot is split by score at $100,000](docs/screenshots/1-home-film.jpg)

![The people's pot: the pot over time with each call marked](docs/screenshots/2-pot-and-trades.jpg)

![All calls: every call sent to the bot, with what it said back, and the comrades' score table under it](docs/screenshots/3-all-calls.jpg)

![The fund manager's page: fund, result and record](docs/screenshots/4-fund-manager.jpg)

## How CoinGecko API is used

Market data for Solana tokens comes from CoinGecko's on-chain API (`/api/v3/onchain`, network `solana`). The code is in `functions/lib/market.ts`. The key is read from the app's secret store as `COINGECKO_API_KEY`: the Pro address is tried first, then the Demo address, and with no key the same routes on the keyless GeckoTerminal address.

| Endpoint | What it gives | Used for |
| --- | --- | --- |
| `/networks/solana/tokens/{mint}/pools` | The token's pools. The busiest one (most volume in 24 hours) gives price, liquidity, pool age, 24h and 1h volume, price change, and the hour's and day's counts of buys, sells, buyers and sellers. | The hard rules (liquidity of $50,000 or more, pool age of 7 days or more), the size cap (2% of the pool's liquidity), and the bot's judgement. Also SOL's own move, as market context. |
| `/networks/solana/pools/{pool}/ohlcv/minute` with `aggregate=5` and `aggregate=15` | 5 and 15 minute candles (2 hours and 24 hours of them). | Judging the call: where the price sits in its 8h and 24h range, the largest 5 minute move. Placing the stop, the target and the alarms. |
| `/networks/solana/pools/{pool}/trades` | The pool's latest trades (300 at most). | Judging: the largest trades and the dollar split between buys and sells. |
| `/networks/solana/tokens/{mint}/info` | Symbol, name, holder count, the top 10 holders' share, the CoinGecko coin id. | Judging (how concentrated the holders are). The coin id is how a token is matched to a Phoenix perp market, never the ticker. |
| `/simple/networks/solana/token_price/{mints}` | The price of every token with an open trade, in one request. | The trade watcher (`functions/watchTrades.ts`), every minute: it saves the price on the trade and rings the bot when a trade reaches an alarm, its stop, its target or its time limit. That is how a close starts. |
| `/search/pools?network=solana` | Pools matching a name or ticker. | Reading a tag that names a token ("long $WIF") instead of giving its address. If more than one token fits, the bot asks for the address instead of guessing. |
| `/coins/markets?ids={coin id}` (under `/api/v3`, not on-chain) | The asset's price, its 1h and 24h change, and its 24h volume across exchanges. | Judging an asset with a Phoenix perp and no Solana pool (BTC, HYPE, gold), by the CoinGecko id Phoenix gives for it. The perp's price is checked against this one: more than 5% apart, no trade. |

How those feed each decision:

- Judging a call: the tag reader takes the snapshot, stores it with the call, and the quick look judges on it at once. If the quick look likes the call, the bot takes a fresh snapshot before it decides to trade.
- Sizing: no trade is larger than 2% of the pool's liquidity, and never larger than the fund. Inside that cap the size is the bot's judgement of the call.
- Stops and targets: set from the candles when the trade opens, then checked against the minute price.
- Closing: the minute price rings the bot. The bot takes a fresh snapshot and decides to close or to hold and move the alarm.

Where the data is credited on the site:

- Home page, under the pot chart in "The people's pot": "Data source: CoinGecko".
- The page of a call on a Solana token: "Data source: CoinGecko", above the numbers stored with the call, each under its endpoint, with the pool's name and the time they were read. A perp traded alone is credited to CoinGecko and Phoenix, each number under the one it came from.

A perp's own price, funding rate and order book are read from Phoenix, not from CoinGecko. For an asset traded as a perp alone (no Solana pool), the asset's price, moves and volume are CoinGecko's, and so is the check on the perp's price. Three limits:

- Its 5 and 15 minute candles are still Phoenix's. CoinGecko's coin candles are 30 minutes at the finest, too coarse for trades of a few hours.
- CoinGecko has no price for raw gold. Tether Gold (XAUT), a token backed by gold, stands in, and the call's page says so.
- Stocks, currencies, silver, copper and oil have no honest CoinGecko match through Phoenix, so they stay on Phoenix alone and are credited to Phoenix.

## How Solana is used

The app runs on OpenApps with Solana mainnet as its chain. The money is USDC.

- The pot. It sits in the app's treasury wallet on Solana: `2ZhD3pjhvKhe4do8Cvn7T7CgduKMn8zCPKUZCuKVD1zi`. For a trade, money leaves the treasury only under an approval the creator gave, and only into the app's own fund account. (The app's running costs on OpenApps are also paid from the treasury when its credits run low.)
- The fund account. For a spot trade, the trade's size moves from the treasury into `fund`, an account the app itself owns on chain: `CArRzRJvA7uSC76XRk9r2aqiMo16Lis1NyHb6heeBMJf`. Only the bot's wallet can move it, and only through three kinds of record whose rules are in `policy.json`: a buy (USDC into the token), a sell (the token back into USDC) and a return to the treasury. The return can go to the treasury's address and nowhere else. The swaps go through the platform's swap step, which the platform's guide says routes through Jupiter on mainnet.
- Perps. The code reads Phoenix perp markets (`functions/lib/phoenix.ts`) and prefers a perp, long or short, at 1x to 3x, when the token has one whose price agrees with spot. An asset with a Phoenix perp and no Solana pool (GOLD, BTC) can be called too, and is traded as a perp alone. A perp's margin goes from the treasury, not through the fund account. No perp has been opened with real money yet: the one try was refused before anything moved. So far every trade has been a spot swap, and a short has never been taken.
- Score. A caller's score is kept on chain in three kinds of record: `pot/official` (everyone's points), `shares/<handle>` (one caller's points) and `wins/<tradeId>` (one winning trade, written once and never changed, which adds its points to the other two). A win's points are its profit as a part of the whole pot when it closed, in hundredths of a percent: $0.17 made on a $9.86 pot is 1.7, and so is $850 made on $50,000. The rule caps them on chain at (back - stake) x 10000 / pot, counting the pot itself from the USDC the treasury and the fund account hold. It cannot see a perp's collateral or tokens held in other open trades; the agent counts those at their stake, which only lowers the number. The rules check a win against the buy record written when the trade opened, so the caller and the stake are fixed before anyone knows the result. At the goal the pot is split by score: a caller's part is their points over everyone's. Until then the site shows scores only, never a percent of the pot or a dollar amount for a person. A loss adds nothing and takes nothing away. The first win (ETCHY) was recorded under an older sum, its gain on the stake, and was restated once on chain to the same 1.7.
- The payout is a self-serve withdrawal from a locked account. The goal record can be written only when the treasury alone holds $100,000 in USDC, counted on chain, with the fund account empty and no trade counted open. Then the creator approves one move of the pot from the treasury into the `payout` account. Money leaves `payout` two ways only: a handle's owner withdraws their own share on the site, once, with the wallet they claimed the handle with (the rule works out the amount from their points; nobody types an amount or an address), or it goes back to the treasury. The bot cannot pay a caller. After the goal the rules refuse every new buy, trade and win.

What the chain does not hold: the verdicts, the trade records the site shows, and prices are app data, not on-chain records. Money in the treasury itself moves by the platform's approvals, not by the app's rules.

## How a call flows

1. Someone on X tags @trycommunist with a trade ("long $SOL, it's cooking"), or tags it in a reply under someone's thesis. No sign-in is needed.
2. The tag reader (`functions/readMentions.ts`) runs every minute. It reads the new tags and works out the token and the direction: code reads the plainest tags, an AI step reads the rest, on Claude Sonnet 5.5, the same model as the quick look. It never guesses. Unsure means it asks. A post that names several tokens is read as one call, and at most two trades come from it. A tag that is not a call may get one line back: a roast, or a straight answer to a real question.
3. Checks in code, the hard rules: the token needs $50,000 of liquidity and a pool 7 days old, a short needs a perp market, a perp traded alone needs $50,000 of open interest and 7 days listed, the fund needs cash, and daily caps stop a flood of tags. A call that fails is dropped with a reply that says why.
4. A call that passes gets a quick look in the same function, at once (`functions/lib/judge.ts`): one AI call on the market numbers just read, and the reply is posted the moment it is judged. Its brief is one question: does this trade make money from here, not is the tweet true. No single signal is required, a read that comes out against the trade is a no, and it sees the bot's own notes from its latest closed trades. A no ends there, with the full reasons on the call's page. A yes is not a trade: the reply says the bot likes the call and is sizing it up, never that it bought. A burst of tags is read and judged side by side, so nobody queues.
5. A liked call rings the bot. The bot is the app's AI agent. It looks closer on fresh numbers, under the same brief. If it takes the call it picks the size, the stop, the target and the time limit (48 hours at most), then opens the trade: a spot buy through the fund account, or a perp from the treasury at 1x to 3x.
6. It replies once more: what it did, or that it passes after all and why, in one line. So nobody hears "I'm in" and then "no". Every reply first passes a check in code (`functions/lib/voice.ts`, `functions/checkReply.ts`): no links, no promises, never "bought" before the buy. The site shows the same three states: liked and sizing, taken, or passed.
7. The trade watcher prices every open trade each minute and rings the bot at an alarm, the stop, the target or the time limit. The bot closes the trade, writes the result and a short note on what it would read differently, and everything goes back to the treasury.
8. A win adds its profit, as a percent of the whole pot, to the caller's score, on chain. A loss adds nothing. The bot replies once more at the close, and on a win it attaches a picture of the call as a newspaper front page (`functions/card.ts`). To withdraw at the goal, a caller signs in on the site and connects X, which claims their handle.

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
- Nothing here is financial advice, and nobody is promised a return. A score is worth nothing unless the pot reaches $100,000.
- The pot is small. It holds about $102 today.
- The bot is an AI. It can be wrong, and it has been: three of its five trades so far lost.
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

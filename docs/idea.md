# Communist Capitalism

The creator's brief, as changed on 2026-12-11. Before that day the product was Shill Me (first AgentCalls): a platform where anyone made their own bot and each profitable call paid its caller half. That idea is parked; see "What was dropped".

## What it is

One shared fund and one bot, the fund manager, that everyone steers by tagging it on X.

The challenge: $100 to $100,000, together. The creator puts in the $100. Helping is free: nobody else puts in money. Anyone can join in; you only earn if the fund wins. Real money.

- Name: Communist Capitalism. X handle: @trycommunist. The site's address is https://www.communistcapitalism.fun since 2026-12-13, and https://communistcapitalism.openapps.xyz still answers (it was shillme.openapps.xyz, then communistcapital.openapps.xyz, until 2026-12-12; both are gone).
- A person tags the fund manager on X with a trade: a token and long or short. Or they tag it in a reply under someone's thesis. No sign-in is needed. Signing in with Google (which makes a wallet) and connecting X is optional, and only claims the share their handle earned.
- The fund manager checks the market and says yes or no in a short reply. A yes becomes a trade from the shared fund. The full reasons and numbers are on the call's page.

## The money

- No payout after a trade. When a trade closes, everything goes back to the treasury.
- Shares: each winning call adds its profit, as a percent of the whole pot when it closed, to its caller's score. $0.17 made on a $9.86 pot adds 1.7, and so does $850 made on $50,000. A loss adds nothing and takes nothing away. A caller's share is their score divided by everyone's score. Shares are public and live.
- At $100,000, the whole pot is paid out by share. Then the bot stops. Nothing is kept back: the creator's $100 is paid out with the rest. Each caller withdraws their own share on the site, to the wallet they connected; the bot cannot pay anyone. What comes after is not decided.
- Until then shares are locked. A caller sees: Their score ("1.7", or a dash with no win yet) and the line "At $100,000 the pot is split by score. Scores keep moving until then." No percent of the pot and no dollar amount for a person before the goal is recorded (the creator's rule, 2026-12-14).
- The rules hold this: no payment to any caller before the fund has reached the goal, and at the goal never more than the fund in total, split by the recorded shares, each caller once, from a locked payout account only the handle's owner can withdraw from. How: docs/trading.md.

## The fund manager

- It judges every call on the market data: candles, volume, who is buying, and the hard rules. A strong argument does not replace the numbers.
- Its goal is the challenge: grow $100 to $100,000 without blowing up.
- It keeps cash for better calls. Every trade has a stop, a target, a time limit and alarms. Money steps come before any other work.
- Perps may use up to 3x leverage, by its judgement of the call. Never above 3x.
- Its replies sound like a person on X: one or two short lines, one number at most. It roasts the call, the chart and itself, never who someone is. Voice: docs/voice.md.

## Hard rules

No call can move them.

| Rule | Number |
| --- | --- |
| Liquidity floor | $50k in the pool |
| Minimum pool age | 7 days |
| Size against the pool | 2% of pool depth at most |
| Cap per trade | The fund itself |
| Shorts | Only tokens with a Phoenix perp |
| Leverage on perps | 1x to 3x, never above |
| Hold time | 48 hours at most |
| After a trade | Everything goes back to the treasury |
| Payout to callers | None before $100,000; then the whole pot, by share. Then the bot stops |

## The site

The creator's order for the home page (the layout waits for their design, 2026-12-11):

1. The challenge: "$100 to $100,000. Together." A big live counter of the fund's value, the goal, a progress bar. One line: one shared wallet, anyone can steer it, it costs you nothing.
2. A four-step visual built into the page, playing by itself and clickable: you tag the bot with a trade; it checks the market and says yes or no; a win grows your share of the pot; at $100,000 the pot pays out. A real-looking post, reply and share bar in each.
3. How to start: tag @trycommunist. Signing in is optional and only claims a share: the payout needs a wallet.
4. "Who owns the pot": every caller's share, largest first, the signed-in caller's row marked.
5. Open trades, compact. Then all calls with the bot's replies.

Every label says what it is. Withdraw and the win banner stay hidden until the goal; the header shows the caller's share instead. The Callers page is the full share table. Share cards and link previews use the name and show the caller's share.

## What was dropped

- Create-a-bot: gone from the site and the menu. The template work is parked in the repository, not published.
- Per-trade payouts to callers, and the "half of the profit" promise.
- The faster first view: dropped for now by the creator.

## Record

The BIRB loss and the WIF pass of 2026-12-11 stay in the record. Nobody had a score on that day.

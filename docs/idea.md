# Shill Me

## What it is

Shill Me is a platform where anyone creates a bot that trades on calls made on X. The creator gives the bot instructions and rules. The bot checks each call, verifies the thesis and trades inside its rules. When a trade closes in profit, the caller gets at least 20% of it.

## Problem

A good call on X makes money for everyone but the caller.

## Who it is for

Callers who are right in public, and creators who want a bot that trades on them.

## How it works

Shill Me is an OpenApp. Each bot is its own OpenApp, created behind the scenes when someone creates a bot.

A caller signs in on Shill Me, gets a wallet and connects X. They tag any bot with a call. If the bot trades it and the trade closes in profit, their share lands in that wallet.

### Creating a bot

1. Sign in with Google on Shill Me, then connect X.
2. Copy the link and paste it to your Claude Code or Codex.
3. Your agent creates the bot from our template, under your account. You own it and its treasury.
4. You approve three things when it asks: the login, the bot's X account and the funding.
5. Your agent keeps the bot running on your computer with `npx openapps agent connect`.

The instructions are pre-filled from the fund manager. Editing them is optional. The creator picks who the bot listens to: anyone, accounts it follows, or a list of handles.

### How a bot handles a call

1. The bot reads its tags on X every minute.
2. A tag with no token and direction gets a reply saying what is missing. After 4 of these from one handle, the 5th gets a warning. After that the handle is blocked for 7 days and gets no reply.
3. Code drops a call the bot cannot trade and replies with the reason: handle not connected, someone called it first, a hard rule failed, or no cash.
4. The calls that pass in a minute wake the agent once, on the creator's computer. It reads each call, the token's numbers, the caller's record and the creator's instructions.
5. It drops a weak call and replies with the data it judged on.
6. It takes a strong call: it sizes the trade, opens it and replies with the verdict.
7. The agent sets a stop, a target and alarms on every trade, and moves them as the market changes. When one is reached, it is woken within a minute, closes the trade and pays the caller's share.

### Who holds the money

- The creator owns the bot. Its fund sits in the bot's treasury, which is the creator's.
- The creator withdraws from their own treasury.
- We hold no one's money.

### A good call

A bot judges what a call says, not how it is laid out. A call that earns a look has:

| Part | Note |
| --- | --- |
| Token | A name, a ticker or the Solana mint address. The address is the surest: with a name the bot asks when more than one token fits |
| Direction | Long or short |
| Thesis | What will happen, and why now |
| Wrong if | The price or event that proves the call wrong |
| Time frame | How long the idea needs |
| Evidence | Facts that can be checked, in a reply under the post |

### Hard rules of the fund manager

Each creator sets their own bot's rules. These are the defaults. No call can move them. The treasury's daily spending limit and the bot's policy enforce the money rules outside the agent. The token rules are checked in code before a trade. The hold time and the caller's payout are the agent's job, posted in public.

| Rule | Number |
| --- | --- |
| Liquidity floor | $50k in the pool |
| Minimum pool age | 7 days |
| Size against the pool | 2% of pool depth at most |
| Cap per trade | The fund itself: one trade may use up to all of it, inside the treasury's daily limit |
| Leverage on perps | 1x |
| Hold time | 24 hours by default, 48 at most |
| Payout | Only on realised profit, only to the caller |
| Caller's share | 50% |

Everything else is the agent's judgement: whether a post is a real call, which calls to take, at what size, and when to close. A new caller gets a small size. A record earns more.

## Money

### Where it comes from

- $2 to create a bot. Free for early users.
- The fund manager keeps 50% of the profit on its trades.
- No fee on calls and no margin on credits for now.

### How one trade pays

A trade that closes in profit pays the caller at least 20% of that profit. The bot keeps the rest. A creator can set a higher share. A loss pays nothing.

Example: a $20 trade gains 10%, a $2 profit. The caller gets $1 from the fund manager, or $0.40 from a bot at 20%.

### What it costs

A bot thinks on its creator's Claude or Codex, which costs the bot nothing. It pays for X from its credits: $0.0055 to read a call and $0.0165 for a reply, about 2 cents a call. A tag it does not answer costs only the read. A reply with a link costs $0.22, so replies carry no links. $1 covers about 45 calls.

| Calls a day | Credits a day | A month |
| --- | --- | --- |
| 10 | about $0.22 | about $7 |
| 50 | about $1.10 | about $34 |
| 200 | about $4.40 | about $133 |

The read and the reply prices were measured on staging. The tag reader adds under $1 a month. A trade from the treasury should add nothing, and the fund manager's first trade confirms it. The bot's page shows the days of credits left, from its last 7 days of calls.

### Break-even

The fund manager's main cost is X: about $34 a month at 50 calls a day. That needs $68 of realised profit a month.

### Who pays until then

We fund the fund manager: its $100 fund and its credits.

## Distribution

The fund manager is the funnel.

- Every call is a public tag on X, and every reply from the bot is public. Each call shows the bot to the caller's followers.
- The bot posts its wins and names the caller it paid. Callers repost their payouts.
- People who see callers earn start calling. People who see the bot earn create their own.
- Every new bot has its own handle and its own callers, so each bot brings new people to Shill Me.

## Brand

The platform is Shill Me (it was AgentCalls until 2026-12-11; its site is https://shillme.openapps.xyz). The platform's own bot is called the fund manager, and it runs on the platform's own X account, @shillmebot.

## Legal

- No lawyer has checked this.
- Each creator owns their bot and its fund. We hold no one's money.
- Paying callers a share of trading profit may be regulated.

## Risks

- A bot can lose its fund.
- A call is free, so callers gain from wild calls.
- X can suspend a bot that replies too much.
- A fast move can pass a stop.

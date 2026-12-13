# Create a bot on Communist Capitalism

You are a coding agent (Claude Code or Codex). The person you work for wants their own bot on Communist Capitalism: a bot that trades on calls people tag it with on X, from its own fund, and pays the caller a share of the profit.

Follow these steps in order. The bot is an OpenApps app that the person owns, with its own agent and its own treasury. Communist Capitalism holds no one's money and gets no access to the bot.

Work in a new, empty folder. Run commands yourself. Stop and ask the person only where a step says so.

## What the person decides

Ask these once, before you start. Each has a default.

| Choice | Default | Limit |
| --- | --- | --- |
| The bot's name | none, ask | 2 to 32 characters |
| The caller's share of profit | 20% | 20% at least |
| Who the bot listens to | anyone | anyone, accounts it follows, or a list of X handles |

They approve four things along the way: the login, the first release on the bot's page, the bot's X account and the fund.

## 1. Sign in

```
npx openapps login
npx openapps whoami --json
```

The login opens a browser page the person approves. Go on when `whoami` shows their account.

## 2. Get the helper

`oa.mjs` calls one OpenApps tool as the signed-in person. It is 65 lines: read it before you run it.

```
curl -sSfL https://www.communistcapitalism.fun/oa.mjs -o oa.mjs
```

## 3. Create the bot's app

Pick the slug: the name in lower case with only letters and digits, an underscore, then four fresh random characters from `a-z0-9`. For "Night Owl": `nightowl_4k2p`.

```
node oa.mjs venue_invoke '{"functionName":"createAgent","clientOperationKey":"create-<slug>","args":{"agentName":"<name>","avatar":null,"identitySlug":"<slug>","idempotencyKey":"<slug>","isPrivate":false,"firstRun":false,"purpose":"<name> is a bot on Communist Capitalism. It trades on calls people tag it with on X, from its own fund, and pays the caller <share>% of the profit when a trade closes in profit.","start":{"kind":"scratch"}}}'
```

Send exactly these fields: `clientOperationKey` sits at the top, next to `functionName` and `args`. A name with a space is fine.

The purpose is public, so it must say the share the person picked. Put their number where `<share>` stands, also when it is not the default: for 25%, the purpose ends "pays the caller 25% of the profit when a trade closes in profit." Never leave 20 there for a person who picked another share. The answer gives `rootAppId`, `mainAppId` and `identitySlug`. Then wait until the app is ready: run this every 20 seconds until `status` is no longer `booting`.

```
node oa.mjs venue_read '{"path":"agentviews/<rootAppId>"}'
```

If `createAgent` is refused, show the person the refusal and stop. Do not retry with another name unless they ask.

## 4. Put the template in

```
npx openapps clone <mainAppId> bot
cd bot
git add openapps.json .gitignore
git commit -m "The app's own config"
curl -sSfL https://www.communistcapitalism.fun/bot-template.tgz | tar -xzf -
node setup-bot.mjs --share <share>
rm setup-bot.mjs
node check-bot.mjs
npm ci --legacy-peer-deps
npm run build
```

After the clone the CLI asks for `openapps.json` and `.gitignore` to be committed before it goes on; the two git lines do that. If `git add` says a file is missing, leave that file out.

`setup-bot.mjs` keeps the app's own id and its agent's address, makes a fresh identity for the bot's own code, and writes the caller's share the person picked into the bot's rules. It must print `"ok": true`. It refuses a share under 20.

`check-bot.mjs` must print no `problems`. It will list the treasury as not set: that is right at this point. The bot's rules refuse to move money out of its fund account until its agent has set and checked the treasury's address in step 9. The build must pass.

## 5. The market data key

This comes before anything runs. The bot reads a token's numbers from CoinGecko, and without the key every function of the bot answers "Function declared secrets unavailable".

Ask the person for a CoinGecko API key (a free demo key works), then, without printing it:

```
npx openapps secret put COINGECKO_API_KEY --app-id <mainAppId>
```

## 6. Post the template and connect the bot's agent

The person cannot publish to the app themselves. The app is held on chain by OpenApps for its agent, so only the bot's own agent publishes. You post the template to the app's page, connect the agent, and ask it to apply the change exactly as written.

Post it. `--slug` is needed: without it the CLI looks for a public app of that name and finds none.

```
git add -A
git commit -m "The Communist Capitalism bot template"
npx openapps propose --title "The Communist Capitalism bot template" --slug <identitySlug> --submit --apply --json
```

`--apply` asks the agent to apply the change as written instead of reviewing and adapting it. If the CLI refuses `--apply`, run the same command without it.

Then connect the bot's agent on this computer, in a second terminal or in the background, and leave it running. It thinks on the person's own Claude or Codex, so thinking costs it nothing.

```
npx openapps agent connect <identitySlug>
```

Add `--engine codex` when you are Codex.

Then tell the agent to publish:

```
node ../oa.mjs send_message '{"rootAppId":"<rootAppId>","body":"Apply the posted change \"The Communist Capitalism bot template\" exactly as written, change nothing else, and publish it."}'
```

## 7. The first release waits for the person

Tell the person this now, so they are not left waiting:

- The first release does not go live at once. It adds two jobs that run every minute: one reads the bot's tags on X, one watches the prices of open trades. A release that adds a job like that waits for the person's approval on the bot's page, or goes live by itself after an hour.
- Ask them to open the bot's page and approve it.
- What the two jobs cost: about 25 cents of the app's credits a day, whether or not anyone calls. Measured on Communist Capitalism's own bot: its first 22 hours with both jobs running cost $0.21, the site and its data included.

Go on when the release is live. Check every minute:

```
node ../oa.mjs venue_read '{"path":"agentviews/<rootAppId>"}'
```

## 8. Two things only the person can do

Ask for both, and wait:

1. Link the bot's X account in the app's Settings on its OpenApps page. This is the account people tag. It should be an account made for the bot.
2. Send the fund to the app's treasury, in USDC. The bot trades only from there, and never more than the fund on one trade.

Tell the person the bot will also ask them for the treasury's address, as the app's Treasury page shows it. The bot checks it on chain and asks them to approve it once, before it can trade spot.

## 9. Start the bot

Only after the release is live and the CoinGecko key is in. Tell the bot's agent what the person chose. It sets itself up from the manual the template gave it.

```
node ../oa.mjs send_message '{"rootAppId":"<rootAppId>","body":"Set yourself up as docs/setup.md says under First run. Name: <name>. Caller share: <share>%. Listen to: <anyone | follows | list: handle1, handle2>."}'
```

Tell the person to switch the bot to Automatic on its page, so it wakes when a call arrives, and to leave `openapps agent connect` running.

## When you are done, tell the person

- The bot's page and site address.
- That the bot takes calls once its X account is linked and its fund has arrived.
- That the bot checks Communist Capitalism once a day for a newer template. It applies fixes itself and asks them before any change to rules, payouts or who may act. Nothing of theirs (name, share, who it listens to, style, their own edits) is overwritten.
- What it costs: about 25 cents of the app's credits a day for the two jobs that run every minute, and about 2 cents for each call it answers. A tag it does not answer costs only the read.
- That callers connect X on https://www.communistcapitalism.fun, which is how the bot knows which wallet to pay.

## If something fails

Stop at the step that failed and show the person the exact answer. Nothing here moves money. The fund moves only when the person sends it.

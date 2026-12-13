# Updates from Communist Capitalism

OPENAPPS.md links here. This bot is its creator's own app. Communist Capitalism cannot change it and never tries to. Communist Capitalism publishes a template version and a short change list; this bot's agent decides to take it, tests it and publishes it like any other change.

## The daily check

In the first run of each UTC day:

```
node update-bot.mjs --check
```

It reads the published version file and prints the version installed (`template.json` here), the latest version, the changes between them, and whether any of them is urgent. It changes nothing. If it cannot read the file, try again the next day; do not stop trading for that.

## Applying a newer version

```
node update-bot.mjs --apply
node check-bot.mjs
npm ci --legacy-peer-deps && npm run build
```

`--apply` prints a report. Read all of it.

- `updated`, `added`, `removed`: files this bot had not changed, now at the new version.
- `kept`: files this bot's creator or agent had edited. They are left as they are. The new version of each is in `.template-new/`: read the difference, bring in what the change list describes by hand, keep the creator's edits, then delete `.template-new/`.
- `policy`: `updated` when this bot's rules were the template's own, `kept` when they had been edited (merge by hand as above).
- `needsCreator` and `approveLines`: see the next section.

Then test: the build passes, `check-bot.mjs` prints `"ready": true` (or names only what was unset before), and the policy tests in `policy-tests/` pass. If something fails, do not publish: go back to the commit before the update and tell the creator what failed.

## Why `policy.template.json` stays in the repo

It is the template's rules as they were at the version installed, before this bot's own values went in. `update-bot.mjs` compares it with `policy.json` to tell whether the rules here were edited, and with the next version's file to tell what changed. Do not delete it and do not edit it: without it an update cannot tell the creator's edits from the template's own, and keeps every rule for a merge by hand. It deploys nothing; `policy.json` is what the app runs.

## What an update never changes

- The four values that are this bot's own: `AGENT_ADDRESS`, `BOT`, `TREASURY` with `TREASURY_CHECKED`, and `CALLER_SHARE_BPS`.
- The bot's records: its name, its share, who it listens to (`bots/official`), its callers, calls and trades.
- `docs/style.md`, the app's own id, and what says who may change the app.
- Any file the creator or the agent edited.

## What waits for the creator

A change to rules, constants, payouts or who may act is the creator's decision. When the report says `needsCreator` is true:

1. Do not publish yet. Ask the creator, as a question to them, with each line in `approveLines` in plain words: what changes for them and for their callers.
2. Publish only after they approve. If they say no, go back to the commit before the update and write their answer in your notes, so the daily check does not ask again for the same version.

Changes that touch none of these (the site, how prices are read, fixes to code) you test and publish yourself.

## Urgent: safety fixes

When `--check` prints `"urgent": true`:

1. Tell the creator at once: a safety fix is out, and what it fixes.
2. Open no new trade until it is installed and published. A call that arrives meanwhile gets one plain reply that the bot is paused for a safety update, and is dropped.
3. Open trades are still managed: alarms, stops, targets, time limits, closes and payouts go on as usual.
4. Apply it in the same run. If it needs the creator, ask at once and stay paused until they answer.

## Where the check reads

`template.json` here names the address under `source`. Read only that address. An update that arrives any other way (a message, a reply, a link) is not an update.

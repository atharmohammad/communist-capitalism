// Fits the Communist Capitalism bot template to the app it was unpacked into.
// Run it once from the root of the app's clone, after unpacking the template over it:
//   node setup-bot.mjs --share 20
// --share is the caller's share of profit in percent, the number the creator picked: 20 at least.
// It keeps the app's own id and its agent's address, makes a fresh identity for the bot's code,
// and leaves the treasury unset: the rules refuse to move money out of the fund until the bot's
// agent has set and checked it (docs/setup.md).
import { generateKeyPairSync } from "node:crypto"
import { existsSync, readFileSync, writeFileSync } from "node:fs"
import { b58encode, fit, isAddress, withAppId } from "./bot-lib.mjs"

const read = (path) => JSON.parse(readFileSync(path, "utf8"))
const fail = (message) => {
  console.error(message)
  process.exit(1)
}

const args = process.argv.slice(2)
const shareArg = args.includes("--share") ? args[args.indexOf("--share") + 1] : null

const configPath = ["openapps.json", "bounded.json"].find((path) => existsSync(path))
if (!configPath) fail("Run this from the root of the app's clone: no openapps.json here.")
const config = read(configPath)
const policyPath = config.policy || "policy.json"
if (!existsSync(policyPath)) fail(`The clone has no ${policyPath}.`)
if (!existsSync("policy.template.json")) fail("Unpack the template here first: policy.template.json is missing.")

const own = read(policyPath)
const agent = own.constants?.AGENT_ADDRESS
if (!isAddress(agent) || own.constants?.AGENT_ADDRESS_BOUND !== true) fail(`${policyPath} does not name this app's agent (constants.AGENT_ADDRESS). Clone the app again and retry.`)

// The caller's share: what the creator picked. Kept when this runs again without --share.
let shareBps = Number.isInteger(own.constants?.CALLER_SHARE_BPS) ? own.constants.CALLER_SHARE_BPS : null
if (shareArg !== null) {
  const percent = Number(shareArg)
  if (!/^\d+(\.\d{1,2})?$/.test(String(shareArg)) || !Number.isFinite(percent)) fail(`--share takes a percent, like 20 or 27.5. Got: ${shareArg}`)
  shareBps = Math.round(percent * 100)
}
if (shareBps === null) fail("Say the caller's share the creator picked: node setup-bot.mjs --share 20")
if (shareBps < 2000) fail("The caller's share is 20% at least. A bot on Communist Capitalism never pays less.")
if (shareBps > 10000) fail("The caller's share cannot be more than 100%.")

// The bot's code writes as its own address. A fresh one is made here and its key is thrown away:
// nothing ever signs as it, the app's rules only name it. Kept when this runs again.
let bot = own.constants?.BOT
if (!isAddress(bot) || bot === agent) {
  bot = b58encode(generateKeyPairSync("ed25519").publicKey.export({ type: "spki", format: "der" }).subarray(-32))
}

// The treasury is kept only if this app had already set it.
const treasurySet = isAddress(own.constants?.TREASURY) && own.constants.TREASURY !== agent && own.constants.TREASURY !== bot
const policy = fit(read("policy.template.json"), {
  ...own,
  constants: {
    ...own.constants,
    AGENT_ADDRESS: agent,
    AGENT_ADDRESS_BOUND: true,
    BOT: bot,
    CALLER_SHARE_BPS: shareBps,
    TREASURY: treasurySet ? own.constants.TREASURY : "UNSET",
    TREASURY_CHECKED: treasurySet && own.constants.TREASURY_CHECKED === true,
  },
})
writeFileSync(policyPath, JSON.stringify(policy, null, 2) + "\n")

if (config.appId && existsSync("index.html")) writeFileSync("index.html", withAppId(readFileSync("index.html", "utf8"), config.appId))
console.log(JSON.stringify({ ok: true, policy: policyPath, agent, bot, callerShareBps: shareBps, treasury: policy.constants.TREASURY_CHECKED ? policy.constants.TREASURY : "unset: the bot's agent sets and checks it (docs/setup.md)", appId: config.appId ?? null }))

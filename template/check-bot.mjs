// Says whether this bot's own values are set, and whether the rules that guard its money are intact.
//   node check-bot.mjs
// "ready": true means the bot may trade spot. It exits 1 when something is wrong, 0 when values are only not set yet.
import { existsSync, readFileSync } from "node:fs"
import { isAddress } from "./bot-lib.mjs"

const read = (path) => JSON.parse(readFileSync(path, "utf8"))
const configPath = ["openapps.json", "bounded.json"].find((path) => existsSync(path))
const policyPath = (configPath && read(configPath).policy) || "policy.json"
const policy = read(policyPath)
const c = policy.constants ?? {}
const unset = []
const problems = []

if (!isAddress(c.AGENT_ADDRESS) || c.AGENT_ADDRESS_BOUND !== true) problems.push("AGENT_ADDRESS is not this app's agent: run setup-bot.mjs in a fresh clone.")
if (!isAddress(c.BOT)) problems.push("BOT is not set: run setup-bot.mjs.")
else if (c.BOT === c.AGENT_ADDRESS) problems.push("BOT must not be the agent's own address.")
for (const [name, fn] of Object.entries(policy.functions ?? {})) {
  if (fn.actAs !== undefined && fn.actAs !== "@const.BOT" && fn.actAs !== c.BOT) problems.push(`Function ${name} acts as an address that is not this bot's BOT.`)
}
if (!Number.isInteger(c.CALLER_SHARE_BPS)) problems.push("CALLER_SHARE_BPS is not set: run setup-bot.mjs --share <percent>.")
else if (c.CALLER_SHARE_BPS < 2000 || c.CALLER_SHARE_BPS > 10000) problems.push("CALLER_SHARE_BPS must be between 2000 (20%) and 10000.")

if (c.TREASURY_CHECKED === true) {
  if (!isAddress(c.TREASURY)) problems.push("TREASURY_CHECKED is true but TREASURY is not an address.")
  else if (c.TREASURY === c.AGENT_ADDRESS || c.TREASURY === c.BOT) problems.push("TREASURY must be the app's treasury, not the agent or the bot's code identity.")
} else if (isAddress(c.TREASURY)) unset.push("TREASURY_CHECKED: the address is set but not checked on chain yet (docs/setup.md).")
else unset.push("TREASURY: not set. Spot buys and payments to the treasury are refused until it is set and checked (docs/setup.md).")

const rule = (path) => policy[path]?.rules?.create ?? ""
if (!rule("fundpays/$id").includes("@const.TREASURY_CHECKED == true") || !rule("fundpays/$id").includes("@newData.to == @const.TREASURY")) problems.push("The fundpays rule no longer holds payments to the checked treasury.")
if (!rule("fundbuys/$id").includes("@const.TREASURY_CHECKED == true")) problems.push("The fundbuys rule no longer waits for the checked treasury.")
if (!rule("closes/$tradeId").includes("@const.CALLER_SHARE_BPS")) problems.push("The closes rule no longer caps the payout at the caller's share.")

const template = existsSync("template.json") ? read("template.json") : null
console.log(
  JSON.stringify(
    {
      ready: problems.length === 0 && unset.length === 0,
      templateVersion: template?.version ?? null,
      agent: c.AGENT_ADDRESS ?? null,
      bot: c.BOT ?? null,
      callerShareBps: c.CALLER_SHARE_BPS ?? null,
      treasury: c.TREASURY_CHECKED === true ? c.TREASURY : null,
      unset,
      problems,
    },
    null,
    2
  )
)
process.exit(problems.length ? 1 : 0)

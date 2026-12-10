// Fits the AgentCalls bot template to the app it was unpacked into.
// Run it once from the root of the app's clone, after unpacking the template over it:
//   node setup-bot.mjs
// It keeps the app's own id and its agent's address, and takes everything else from the template.
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs"

const read = (path) => JSON.parse(readFileSync(path, "utf8"))
const fail = (message) => {
  console.error(message)
  process.exit(1)
}

const configPath = ["openapps.json", "bounded.json"].find((path) => existsSync(path))
if (!configPath) fail("Run this from the root of the app's clone: no openapps.json here.")
const config = read(configPath)
const policyPath = config.policy || "policy.json"
if (!existsSync(policyPath)) fail(`The clone has no ${policyPath}.`)
if (!existsSync("policy.template.json")) fail("Unpack the template here first: policy.template.json is missing.")

const own = read(policyPath)
const agent = own.constants?.AGENT_ADDRESS
if (!agent || own.constants?.AGENT_ADDRESS_BOUND !== true) fail(`${policyPath} does not name this app's agent (constants.AGENT_ADDRESS). Clone the app again and retry.`)

const policy = read("policy.template.json")
policy.constants = { ...policy.constants, AGENT_ADDRESS: agent, AGENT_ADDRESS_BOUND: true }
// What says who may change the app stays the app's own.
for (const key of ["oapp", "build", "access", "governance", "openApps"]) {
  if (own[key] !== undefined) policy[key] = own[key]
  else delete policy[key]
}
writeFileSync(policyPath, JSON.stringify(policy, null, 2) + "\n")
rmSync("policy.template.json")

if (config.appId && existsSync("index.html")) {
  const html = readFileSync("index.html", "utf8")
  writeFileSync("index.html", html.replace(/(<meta name="bounded-app-id" content=")[^"]*(")/, `$1${config.appId}$2`))
}
console.log(JSON.stringify({ ok: true, policy: policyPath, agent, appId: config.appId ?? null }))

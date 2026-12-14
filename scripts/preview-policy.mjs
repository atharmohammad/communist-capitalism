// Writes the copy of policy.json a test-chain preview gets, so the whole path can be run there with test money.
// Usage: node scripts/preview-policy.mjs <out file> <agent address> <treasury address>
// What differs from the live policy, and why:
// - AGENT_ADDRESS is a preview tester's wallet: on a preview that tester signs the on-chain records the agent signs live.
// - TREASURY is a tester's wallet too, so money sent "back to the treasury" can be read on the test chain.
// - Functions may also be invoked by the real agent account, which owns the preview, so test input can be sent from a file.
// - Functions carry no secrets (a preview has no CoinGecko key; the reader then uses CoinGecko's keyless address).
// - testFeed is added: the real tag reader on made-up tags (functions/testFeed.ts).
// - judgeTest is added: the quick judge on one call and a snapshot handed in, writing nothing (functions/judgeTest.ts).
// - The every-minute schedules are left out: nothing reads X or prices on its own there.
// Never deploy its output to the live app.
import { readFileSync, writeFileSync } from "node:fs"

const [out, agent, treasury] = process.argv.slice(2)
if (!out || !agent || !treasury) throw new Error("usage: preview-policy.mjs <out> <agent> <treasury>")
const policy = JSON.parse(readFileSync(new URL("../policy.json", import.meta.url), "utf8"))
const realAgent = policy.constants.AGENT_ADDRESS
policy.constants.AGENT_ADDRESS = agent
delete policy.constants.AGENT_ADDRESS_BOUND
policy.constants.TREASURY = treasury
for (const fn of Object.values(policy.functions)) {
  delete fn.secrets
  if (typeof fn.auth === "string") fn.auth = fn.auth.replaceAll("@user.id == @const.AGENT_ADDRESS", `(@user.id == @const.AGENT_ADDRESS || @user.address == @const.AGENT_ADDRESS || @user.id == '${realAgent}')`)
}
policy.functions.judgeTest = { auth: policy.functions.readMentions.auth, entry: "functions/judgeTest.ts", timeout: 90 }
policy.functions.testFeed = { auth: policy.functions.readMentions.auth, entry: "functions/testFeed.ts", actAs: policy.functions.readMentions.actAs, timeout: 120 }
for (const key of Object.keys(policy)) if (policy[key] && typeof policy[key] === "object" && policy[key].schedule) delete policy[key].schedule
policy.ogRoutes = []
writeFileSync(out, JSON.stringify(policy, null, 2))
console.log("wrote", out)

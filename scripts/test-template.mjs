// Tests the bot template without creating any app: packs it to a temporary folder, puts it into a
// pretend clone of a new app, sets it up, checks it, and runs updates against it.
//   node scripts/test-template.mjs      (also: npm run test:template)
// It fails if any address of ours is in the packed template.
import { spawnSync } from "node:child_process"
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { b58decode, b58encode, isAddress, plain, sha256, tar, untar } from "../template/bot-lib.mjs"

let passed = 0
const failed = []
const check = (name, ok, detail = "") => {
  if (ok) passed += 1
  else failed.push(detail ? `${name}: ${detail}` : name)
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok || !detail ? "" : ` (${detail})`}`)
}
const node = (cwd, ...args) => {
  const run = spawnSync(process.execPath, args, { cwd, encoding: "utf8" })
  let json = null
  try {
    json = JSON.parse(run.stdout)
  } catch {}
  return { code: run.status, out: run.stdout, err: run.stderr, json }
}
const readJson = (path) => JSON.parse(readFileSync(path, "utf8"))
const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((entry) => (entry.isDirectory() ? walk(join(dir, entry.name)) : [join(dir, entry.name)]))
const writeAll = (dir, files) => {
  for (const [path, body] of files) {
    mkdirSync(dirname(join(dir, path)), { recursive: true })
    writeFileSync(join(dir, path), body)
  }
}
const fakeAddress = (seed) => b58encode(Buffer.from(sha256(seed), "hex"))

const tmp = mkdtempSync(join(tmpdir(), "template-test-"))
const out = join(tmp, "out")

// 1. Pack while closed, to a local folder.
const packed = node(process.cwd(), "scripts/pack-template.mjs", "--out", out)
check("the packer writes to a local folder while create-a-bot is closed", packed.code === 0 && ["create-bot.md", "oa.mjs", "bot-template.tgz", "template.json"].every((name) => existsSync(join(out, name))), packed.err.trim())
if (packed.code !== 0) process.exit(1)
const files = untar(readFileSync(join(out, "bot-template.tgz")))
const published = readJson(join(out, "template.json"))

// 2. Nothing of ours is in it.
const ours = { ...readJson("scripts/ours.json").addresses }
const live = readJson("policy.json").constants
Object.assign(ours, { "policy AGENT_ADDRESS": live.AGENT_ADDRESS, "policy BOT": live.BOT, "policy TREASURY": live.TREASURY, "openapps.json appId": readJson("openapps.json").appId })
const leaks = []
for (const [path, body] of [...files, ["create-bot.md", readFileSync(join(out, "create-bot.md"))], ["oa.mjs", readFileSync(join(out, "oa.mjs"))]]) {
  const text = body.toString("latin1")
  for (const [what, value] of Object.entries(ours)) if (text.includes(value)) leaks.push(`${what} in ${path}`)
}
check("no address or id of ours is in the packed template or the steps", leaks.length === 0, leaks.join("; "))
// Any other Solana address in it must be one we know is public (a token, a program), so a new address of ours cannot slip in unseen.
const PUBLIC = new Set(readJson("scripts/ours.json").publicAddresses)
const unknown = new Set()
for (const [path, body] of files) {
  if (path === "package-lock.json" || path === "template.json" || path === "public/favicon.svg") continue
  for (const word of body.toString("latin1").match(/[1-9A-HJ-NP-Za-km-z]{32,44}/g) ?? []) if (isAddress(word) && !PUBLIC.has(word) && !/^[a-z]+$|^[A-Z]+$|^[A-Za-z]+$/.test(word)) unknown.add(`${word} in ${path}`)
}
check("every address in the template is a known public one", unknown.size === 0, [...unknown].join("; "))
const templatePolicy = JSON.parse(files.get("policy.template.json"))
check("the template ships placeholders, not values, for what is each bot's own", templatePolicy.constants.TREASURY === "UNSET" && templatePolicy.constants.TREASURY_CHECKED === false && templatePolicy.constants.BOT === "SET_BY_SETUP_BOT" && templatePolicy.constants.AGENT_ADDRESS === "SET_BY_SETUP_BOT" && templatePolicy.constants.CALLER_SHARE_BPS === "SET_BY_SETUP_BOT")
check("every function that writes acts as the bot's own BOT", Object.values(templatePolicy.functions).filter((fn) => fn.actAs !== undefined).every((fn) => fn.actAs === "@const.BOT") && Object.values(templatePolicy.functions).some((fn) => fn.actAs))
check("the template has no rules for people's profiles, the handle list, Connect X or the wallet lookup", !templatePolicy["profiles/$userId"] && !templatePolicy["handles/$handle"] && !templatePolicy.auth?.connections && !templatePolicy.functions.wallet && !files.has("functions/wallet.ts"))

// 3. The manual and the docs.
const manual = files.get("OPENAPPS.md").toString("utf8")
check("the bot's manual fits the 8192 byte limit", Buffer.byteLength(manual) <= 8192, `${Buffer.byteLength(manual)} bytes`)
const links = [...manual.matchAll(/\]\(([^)#]+)\)/g)].map((m) => m[1]).filter((link) => !/^https?:/.test(link))
check("every file the manual links to is in the template", links.length >= 4 && links.every((link) => files.has(link)), links.filter((link) => !files.has(link)).join(", "))
check("the manual names the collection that rings the agent", /\bdoorbells\b/.test(manual))
const trading = files.get("docs/trading.md").toString("utf8")
const voice = files.get("docs/voice.md").toString("utf8")
check("the trading rules ship, from our own, without our parts", trading.includes("Cash is for calls that have not come in yet") && trading.includes("`CALLER_SHARE_BPS`") && !trading.includes("5000") && !trading.includes("<!--") && trading.includes("TREASURY_CHECKED"))
check("the voice rules ship, and the style is left to the bot's creator", voice.includes("What never bends") && voice.includes("style.md") && !voice.includes("Samples") && !voice.includes("<!--") && files.has("docs/style.md"))
const ourTrading = readFileSync("docs/trading.md", "utf8")
const sharedLines = trading.split("\n").filter((line) => line.startsWith("- ") && !/setup\.md|fund_bridge` once/.test(line))
check("every shared trading rule in the template is word for word in ours", sharedLines.length > 15 && sharedLines.every((line) => ourTrading.includes(line)), sharedLines.filter((line) => !ourTrading.includes(line)).map((line) => line.slice(0, 50)).join(" | "))

// 4. The steps call the tools with the fields they take (read from the CLI's own tool list on 2026-12-11).
const TOOLS = { venue_invoke: { all: ["functionName", "args", "clientOperationKey"], need: ["functionName", "clientOperationKey"] }, venue_read: { all: ["path", "limit", "cursor", "filter", "sort"], need: ["path"] }, send_message: { all: ["rootAppId", "body", "messageId"], need: ["rootAppId", "body"] } }
const steps = readFileSync(join(out, "create-bot.md"), "utf8")
const calls = [...steps.matchAll(/^node (?:\.\.\/)?oa\.mjs (\w+) '(.*)'$/gm)]
const badCalls = []
for (const [, tool, raw] of calls) {
  let args
  try {
    args = JSON.parse(raw)
  } catch {
    badCalls.push(`${tool}: not JSON`)
    continue
  }
  const spec = TOOLS[tool]
  if (!spec) badCalls.push(`${tool}: unknown tool`)
  else {
    for (const key of Object.keys(args)) if (!spec.all.includes(key)) badCalls.push(`${tool}: no field "${key}"`)
    for (const key of spec.need) if (!(key in args)) badCalls.push(`${tool}: "${key}" is missing`)
  }
}
check("every tool call in the create steps uses the tool's real fields", calls.length === 5 && badCalls.length === 0, badCalls.join("; ") || `${calls.length} calls found`)
check("the create steps pass the share the creator picked", steps.includes("node setup-bot.mjs --share <share>") && steps.includes("node check-bot.mjs"))
const at = (text) => steps.indexOf(text)
check(
  "the steps post with the slug, connect the agent before it publishes, and put the key before First run",
  steps.includes("--slug <identitySlug> --submit --apply") && at("secret put COINGECKO_API_KEY") > 0 && at("secret put COINGECKO_API_KEY") < at("openapps propose") && at("openapps propose") < at("openapps agent connect") && at("openapps agent connect") < at("Apply the posted change") && at("Apply the posted change") < at("under First run"),
)
check("the steps say the first release waits and what the two jobs cost", /waits for the person's approval on the bot's page, or goes live by itself after an hour/.test(steps) && /cents of the app's credits a day/.test(steps))

// 5. Set up a pretend new app from the template.
const AGENT = fakeAddress("a new app's agent")
const newBot = (name) => {
  const dir = join(tmp, name)
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, "openapps.json"), JSON.stringify({ appId: "0123456789abcdef01234567", policy: "policy.json" }))
  writeFileSync(join(dir, "policy.json"), JSON.stringify({ oapp: true, constants: { AGENT_ADDRESS: AGENT, AGENT_ADDRESS_BOUND: true }, build: { defaultProfile: "its-own" } }))
  writeAll(dir, files)
  return dir
}
const bot = newBot("bot")
check("setup refuses to run without the share", node(bot, "setup-bot.mjs").code === 1)
check("setup refuses a share under 20%", node(bot, "setup-bot.mjs", "--share", "19.99").code === 1 && node(bot, "setup-bot.mjs", "--share", "0").code === 1)
check("setup refuses a share that is not a number", node(bot, "setup-bot.mjs", "--share", "half").code === 1 && node(bot, "setup-bot.mjs", "--share", "101").code === 1)
check("a refused setup leaves the app's rules untouched", readJson(join(bot, "policy.json")).constants.BOT === undefined)
const setup = node(bot, "setup-bot.mjs", "--share", "27.5")
const policy = () => readJson(join(bot, "policy.json"))
const c = policy().constants
check("setup succeeds with the picked share", setup.code === 0 && setup.json?.ok === true, setup.err)
check("CALLER_SHARE_BPS is the share the creator picked", c.CALLER_SHARE_BPS === 2750)
check("the agent is the new app's own", c.AGENT_ADDRESS === AGENT && c.AGENT_ADDRESS_BOUND === true)
check("BOT is a fresh address of the bot's own", isAddress(c.BOT) && c.BOT !== AGENT && !Object.values(ours).includes(c.BOT))
check("TREASURY is left unset and unchecked", c.TREASURY === "UNSET" && c.TREASURY_CHECKED === false)
check("what says who may change the app stays the app's own", policy().oapp === true && policy().build.defaultProfile === "its-own")
check("the site carries the new app's id", readFileSync(join(bot, "index.html"), "utf8").includes('content="0123456789abcdef01234567"'))
const second = newBot("bot2")
node(second, "setup-bot.mjs", "--share", "20")
check("two bots never share a BOT", isAddress(readJson(join(second, "policy.json")).constants.BOT) && readJson(join(second, "policy.json")).constants.BOT !== c.BOT)
node(bot, "setup-bot.mjs")
check("running setup again keeps the bot's BOT and share", policy().constants.BOT === c.BOT && policy().constants.CALLER_SHARE_BPS === 2750)
const madeLeaks = walk(bot).filter((path) => Object.values(ours).some((value) => readFileSync(path, "latin1").includes(value)))
check("no address of ours is in the set-up bot", madeLeaks.length === 0, madeLeaks.join(", "))

// 6. The money rules of a set-up bot.
const rule = (path) => policy()[path].rules.create
check("payments to the treasury are refused until it is set and checked", rule("fundpays/$id").includes("@const.TREASURY_CHECKED == true") && rule("fundpays/$id").includes("@newData.to == @const.TREASURY"))
check("spot buys are refused until the treasury is set and checked", rule("fundbuys/$id").includes("@const.TREASURY_CHECKED == true"))
check("the payout is capped at the bot's own share", rule("closes/$tradeId").includes("* @const.CALLER_SHARE_BPS // 10000"))
let checked = node(bot, "check-bot.mjs")
check("check-bot: not ready, and it says the treasury is not set", checked.code === 0 && checked.json?.ready === false && checked.json.unset.length === 1 && /TREASURY/.test(checked.json.unset[0]) && checked.json.problems.length === 0, checked.out)
const TREASURY = fakeAddress("the new app's treasury")
const setConstants = (dir, values) => {
  const p = readJson(join(dir, "policy.json"))
  Object.assign(p.constants, values)
  writeFileSync(join(dir, "policy.json"), JSON.stringify(p, null, 2) + "\n")
}
setConstants(bot, { TREASURY })
checked = node(bot, "check-bot.mjs")
check("check-bot: an address that is set but not checked is still not ready", checked.json?.ready === false && /TREASURY_CHECKED/.test(checked.json.unset[0]))
setConstants(bot, { TREASURY: AGENT, TREASURY_CHECKED: true })
check("check-bot: refuses the agent's own address as the treasury", node(bot, "check-bot.mjs").code === 1)
setConstants(bot, { TREASURY, TREASURY_CHECKED: true })
checked = node(bot, "check-bot.mjs")
check("check-bot: ready once the treasury is set and checked", checked.code === 0 && checked.json?.ready === true && checked.json.treasury === TREASURY)
setConstants(bot, { CALLER_SHARE_BPS: 1500 })
check("check-bot: refuses a share under 20%", node(bot, "check-bot.mjs").code === 1)
setConstants(bot, { CALLER_SHARE_BPS: 2750 })

// 7. Updates. Version 2 is made here from version 1: a code fix, a new file, a changed rule, a changed design file and a changed style file.
const makeVersion = (name, edit, change) => {
  const dir = join(tmp, name)
  const next = new Map(files)
  edit(next)
  const lock = Object.fromEntries([...next.keys()].filter((path) => path !== "template.json").sort().map((path) => [path, sha256(plain(path, next.get(path)))]))
  const versionFile = JSON.stringify({ ...published, version: change.version, changes: [...published.changes, change], files: lock }, null, 2) + "\n"
  next.set("template.json", Buffer.from(versionFile))
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, "template.json"), versionFile)
  writeFileSync(join(dir, "bot-template.tgz"), tar(new Map([...next].sort(([a], [b]) => (a < b ? -1 : 1)))))
  return dir
}
const append = (map, path, text) => map.set(path, Buffer.concat([map.get(path), Buffer.from(text)]))
const v2 = makeVersion(
  "v2",
  (next) => {
    append(next, "src/lib/data.ts", "\n// a code fix\n")
    append(next, "DESIGN.md", "\nA design change from the template.\n")
    append(next, "docs/style.md", "\nThe template's new default style.\n")
    next.set("src/lib/new-file.ts", Buffer.from("export const added = true\n"))
    next.delete("src/lib/create-open.ts")
    const p = JSON.parse(next.get("policy.template.json"))
    p["fundsells/$id"].rules.create += " && @newData.slippageBps >= 1"
    p.constants.TREASURY = "CHANGED_BY_TEMPLATE"
    p.constants.NEW_LIMIT = 7
    next.set("policy.template.json", Buffer.from(JSON.stringify(p, null, 2) + "\n"))
  },
  { version: published.version + 1, date: "2026-12-12", urgent: true, approve: true, summary: "A safety fix to the sell rule.", approveLine: "Sells must ask for some slippage room." }
)
// The bot's creator has made the bot their own.
writeFileSync(join(bot, "DESIGN.md"), readFileSync(join(bot, "DESIGN.md"), "utf8") + "\nThe creator's own design note.\n")
writeFileSync(join(bot, "docs/style.md"), "Dry, short, never rude.\n")
writeFileSync(join(bot, "my-own-file.md"), "mine\n")
const before = policy().constants
const peek = node(bot, "update-bot.mjs", "--check", "--from", v2)
check("the daily check sees the newer version and that it is urgent", peek.code === 0 && peek.json?.newer === true && peek.json.urgent === true && peek.json.latest === published.version + 1 && peek.json.changes.length === 1, peek.out + peek.err)
check("the daily check changes nothing", readJson(join(bot, "template.json")).version === published.version && !readFileSync(join(bot, "src/lib/data.ts"), "utf8").includes("a code fix"))
const applied = node(bot, "update-bot.mjs", "--apply", "--from", v2)
const r = applied.json ?? {}
check("the update applies", applied.code === 0 && r.ok === true, applied.out + applied.err)
check("a file the bot had not changed is updated", r.updated?.includes("src/lib/data.ts") && readFileSync(join(bot, "src/lib/data.ts"), "utf8").includes("a code fix"))
check("a file new in the version is added, a dropped one removed", r.added?.includes("src/lib/new-file.ts") && existsSync(join(bot, "src/lib/new-file.ts")) && r.removed?.includes("src/lib/create-open.ts") && !existsSync(join(bot, "src/lib/create-open.ts")))
check("a file the creator edited is kept, with the new version set aside", r.kept?.includes("DESIGN.md") && readFileSync(join(bot, "DESIGN.md"), "utf8").includes("The creator's own design note.") && !readFileSync(join(bot, "DESIGN.md"), "utf8").includes("from the template") && existsSync(join(bot, ".template-new/DESIGN.md")))
check("the creator's style is never touched", readFileSync(join(bot, "docs/style.md"), "utf8") === "Dry, short, never rude.\n" && !existsSync(join(bot, ".template-new/docs/style.md")))
check("the creator's own files are left alone", readFileSync(join(bot, "my-own-file.md"), "utf8") === "mine\n")
const after = policy().constants
check("the bot's agent, BOT, treasury and share survive the update", after.AGENT_ADDRESS === before.AGENT_ADDRESS && after.BOT === before.BOT && after.TREASURY === TREASURY && after.TREASURY_CHECKED === true && after.CALLER_SHARE_BPS === 2750)
check("the new rule and the new constant arrive", r.policy === "updated" && policy()["fundsells/$id"].rules.create.endsWith("@newData.slippageBps >= 1") && after.NEW_LIMIT === 7 && policy().build.defaultProfile === "its-own")
check("a rule change waits for the creator, with a plain line", r.needsCreator === true && r.approveLines?.[0]?.includes("Sells must ask for some slippage room.") && r.reasons.length >= 1)
check("the site still carries the bot's own id", readFileSync(join(bot, "index.html"), "utf8").includes('content="0123456789abcdef01234567"'))
check("the bot is on the new version and still ready", readJson(join(bot, "template.json")).version === published.version + 1 && node(bot, "check-bot.mjs").json?.ready === true)
check("checking again finds nothing newer", node(bot, "update-bot.mjs", "--check", "--from", v2).json?.newer === false)

// A code-only version needs nobody.
const b3 = newBot("bot3")
node(b3, "setup-bot.mjs", "--share", "20")
const codeOnly = makeVersion("v2-code", (next) => append(next, "src/lib/data.ts", "\n// a code fix\n"), { version: published.version + 1, date: "2026-12-12", urgent: false, approve: false, summary: "A fix to how prices are shown." })
const r3 = node(b3, "update-bot.mjs", "--apply", "--from", codeOnly).json ?? {}
check("a code-only update does not wait for the creator and is not urgent", r3.ok === true && r3.needsCreator === false && r3.urgent === false && r3.policy === "same" && r3.updated.length === 1)

// Rules the bot's creator edited are never overwritten.
const b4 = newBot("bot4")
node(b4, "setup-bot.mjs", "--share", "20")
const p4 = readJson(join(b4, "policy.json"))
p4["fundbuys/$id"].rules.create += " && @newData.usdcIn <= 50000000"
writeFileSync(join(b4, "policy.json"), JSON.stringify(p4, null, 2) + "\n")
const r4 = node(b4, "update-bot.mjs", "--apply", "--from", v2).json ?? {}
check("rules the creator edited are kept, and the new ones set aside to merge", r4.policy === "kept" && readJson(join(b4, "policy.json"))["fundbuys/$id"].rules.create.endsWith("<= 50000000") && existsSync(join(b4, ".template-new/policy.template.json")) && r4.needsCreator === true)

// An archive that does not match its version file is refused whole.
const b5 = newBot("bot5")
node(b5, "setup-bot.mjs", "--share", "20")
const bad = join(tmp, "bad")
cpSync(v2, bad, { recursive: true })
const tampered = untar(readFileSync(join(bad, "bot-template.tgz")))
append(tampered, "functions/readMentions.ts", "\n// slipped in\n")
writeFileSync(join(bad, "bot-template.tgz"), tar(tampered))
const r5 = node(b5, "update-bot.mjs", "--apply", "--from", bad)
check("an archive that does not match its version file changes nothing", r5.code === 1 && r5.json?.ok === false && readJson(join(b5, "template.json")).version === published.version && !readFileSync(join(b5, "functions/readMentions.ts"), "utf8").includes("slipped in"))
check("a source that is not https or a folder is refused", node(b5, "update-bot.mjs", "--check", "--from", "http://example.test").code === 1)

// 8. A test address can stand in for ours.
const staged = node(process.cwd(), "scripts/pack-template.mjs", "--out", join(tmp, "staging"), "--base", "https://staging.example.test", "--api", "https://staging-api.example.test")
const stagedFiles = staged.code === 0 ? untar(readFileSync(join(tmp, "staging", "bot-template.tgz"))) : new Map()
const site = readFileSync("src/lib/mode.ts", "utf8").match(/PLATFORM_URL = "([^"]+)"/)[1]
check("--base and --api replace our addresses everywhere", staged.code === 0 && ![...stagedFiles.values()].some((body) => body.toString("latin1").includes(site)) && !readFileSync(join(tmp, "staging", "create-bot.md"), "utf8").includes(site) && readJson(join(tmp, "staging", "template.json")).source === "https://staging.example.test" && JSON.parse(stagedFiles.get("policy.template.json")).boundaries.egress[0].allow.includes("staging-api.example.test"), staged.err)

rmSync(tmp, { recursive: true, force: true })
console.log(`\n${passed} passed, ${failed.length} failed`)
if (failed.length) {
  console.log(failed.map((line) => `- ${line}`).join("\n"))
  process.exit(1)
}

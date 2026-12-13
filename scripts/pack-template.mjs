// Packs the create-a-bot files: create-bot.md, oa.mjs, bot-template.tgz and template.json (the version and change list).
//
//   node scripts/pack-template.mjs
//       With the site build. Publishes the four files in dist/ only when CREATE_OPEN in
//       src/lib/create-open.ts is true; while it is false it removes them, so the live site serves none.
//   node scripts/pack-template.mjs --out <folder> [--base <site address>] [--api <api address>]
//       Writes the four files to a local folder whatever CREATE_OPEN says, for testing while closed.
//       --base replaces Communist Capitalism's site address in the steps and the template; --api replaces the address
//       a bot's code asks for a caller's wallet.
//
// The template is this app's own source with the platform-only parts left out, the files under
// template/ laid over it, and every value that is ours replaced by a placeholder: a bot's agent,
// BOT, TREASURY and caller's share are its own. It refuses to pack if an address of ours is left in.
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { plain, sha256, tar } from "../template/bot-lib.mjs"

const args = process.argv.slice(2)
const opt = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : null)
const outDir = opt("--out")
const open = /CREATE_OPEN = true/.test(readFileSync("src/lib/create-open.ts", "utf8"))
const NAMES = ["create-bot.md", "oa.mjs", "bot-template.tgz", "template.json"]

if (!outDir && !open) {
  for (const name of NAMES) rmSync(join("dist", name), { force: true })
  console.log("create-a-bot is closed: steps and template not published")
  process.exit(0)
}

const SITE = readFileSync("src/lib/mode.ts", "utf8").match(/PLATFORM_URL = "([^"]+)"/)[1]
const API = readFileSync("functions/lib/calls.ts", "utf8").match(/PLATFORM_API = "([^"]+)"/)[1]
const base = (opt("--base") || SITE).replace(/\/$/, "")
const api = (opt("--api") || API).replace(/\/$/, "")
const must = (ok, message) => {
  if (!ok) throw new Error(`pack-template: ${message}`)
}

// Functions only the platform runs: the wallet lookup, the shared receipt picture, and who pays for a caller's withdrawal.
const PLATFORM_ONLY = ["wallet.ts", "card.ts", "sponsor.ts", join("lib", "png.ts")].map((name) => join("functions", name))
// What a bot's app needs from this source. Anything not named here stays out.
const TOP = [".gitignore", "DESIGN.md", "components.json", "index.html", "package.json", "package-lock.json", "tsconfig.json", "tsconfig.app.json", "tsconfig.node.json", "vite.config.ts", "public/favicon.svg"]
const walk = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => (entry.isDirectory() ? walk(join(dir, entry.name)) : [join(dir, entry.name)]))
const files = [...TOP.filter((path) => existsSync(path)), ...walk("src"), ...walk("functions").filter((path) => !PLATFORM_ONLY.includes(path)), ...walk("agent")]

const stage = mkdtempSync(join(tmpdir(), "bot-template-"))
const put = (from, to) => {
  mkdirSync(dirname(join(stage, to)), { recursive: true })
  cpSync(from, join(stage, to))
}
const text = (to, body) => {
  mkdirSync(dirname(join(stage, to)), { recursive: true })
  writeFileSync(join(stage, to), body)
}
for (const path of files) put(path, path)
// The template's own files lie over the source: its manual, its docs and its scripts.
for (const path of walk("template")) {
  const rel = path.slice("template/".length)
  if (rel === "changes.json") continue
  put(path, rel === "mode.ts" ? "src/lib/mode.ts" : rel)
}

// The trading and voice rules come from our own docs, so a bot is never behind them:
// what sits between "platform" marks is ours alone and is dropped; a "bot" comment is opened.
const forBot = (doc) =>
  doc
    .replace(/<!-- Shared with[\s\S]*?-->\n?/g, "")
    .replace(/<!-- platform -->[\s\S]*?<!-- \/platform -->\n?/g, "")
    .replace(/<!-- bot\n([\s\S]*?)-->\n?/g, "$1")
    .replace(/\n{3,}/g, "\n\n")
    .trimStart()
for (const name of ["trading.md", "voice.md"]) {
  const doc = forBot(readFileSync(join("docs", name), "utf8"))
  must(!doc.includes("<!--") && !doc.includes("-->"), `docs/${name} has an unclosed platform or bot mark`)
  text(join("docs", name), doc)
}

// The bot's rules: ours without the parts only the platform has (people's profiles, the handle
// list, Connect X, the wallet lookup), and with every value that is ours made the bot's own.
const policy = JSON.parse(readFileSync("policy.json", "utf8"))
const ourBot = policy.constants.BOT
delete policy["profiles/$userId"]
delete policy["handles/$handle"]
delete policy.auth?.connections
delete policy.functions.wallet
// Callers hold their money on Communist Capitalism, so a bot has no withdrawals, win banner or share picture of its own.
delete policy.functions.card
delete policy.functions.sponsor
delete policy["seen/$userId"]
delete policy["out/$coin/withdrawals/$id"]
delete policy.ogRoutes
delete policy.constants.FREE_SENDS_WALLET_DAY
delete policy.constants.FREE_SENDS_APP_DAY
// A bot's code calls Communist Capitalism's wallet lookup, so its functions may reach that one address.
for (const egress of policy.boundaries.egress) egress.allow.push(new URL(api).hostname)
// setup-bot.mjs sets the first three. TREASURY stays unset until the bot's agent has checked it.
policy.constants = { ...policy.constants, AGENT_ADDRESS: "SET_BY_SETUP_BOT", BOT: "SET_BY_SETUP_BOT", CALLER_SHARE_BPS: "SET_BY_SETUP_BOT", TREASURY: "UNSET", TREASURY_CHECKED: false }
for (const fn of Object.values(policy.functions)) if (fn.actAs !== undefined) {
  must(fn.actAs === ourBot || fn.actAs === "@const.BOT", "a function acts as an address that is not BOT")
  fn.actAs = "@const.BOT"
}
// No money leaves the fund for "the treasury", and none goes in to be traded, until the treasury is set and checked.
const lock = (path, needle) => {
  const rules = policy[path]?.rules
  must(rules?.create?.includes(needle), `${path} lost the rule the treasury lock hangs on`)
  rules.create = rules.create.replace("@user.address == @const.AGENT_ADDRESS && ", "@user.address == @const.AGENT_ADDRESS && @const.TREASURY_CHECKED == true && ")
  must(rules.create.includes("@const.TREASURY_CHECKED == true"), `${path} could not take the treasury lock`)
}
lock("fundpays/$id", "@newData.to == @const.TREASURY")
lock("fundbuys/$id", "@newData.usdcIn > 0")
must(policy["closes/$tradeId"].rules.create.includes("@const.CALLER_SHARE_BPS // 10000"), "the closes rule no longer uses CALLER_SHARE_BPS")
must(policy["closes/$tradeId"].rules.create.includes("get(/fundbuys/$tradeId).wallet"), "the closes rule no longer checks the buy record")
// A bot keeps no list of connected handles: the wallet a caller connected on Communist Capitalism is saved on the call by the tag reader.
{
  const rules = policy["trades/$tradeId"].rules
  const ours = "get(/handles/@newData.handle).wallet"
  must(rules.create.includes(ours), "the trades rule no longer checks the caller's connected wallet")
  rules.create = rules.create.split(ours).join("get(/calls/@newData.callId).wallet")
  must(!JSON.stringify(policy).includes("get(/handles/"), "a rule still reads the handles list a bot does not have")
}
text("policy.template.json", JSON.stringify(policy, null, 2) + "\n")

// The template builds only its site: the packer is not part of it.
const pkg = JSON.parse(readFileSync(join(stage, "package.json"), "utf8"))
pkg.scripts.build = pkg.scripts.build.replace(" && node scripts/pack-template.mjs", "")
for (const name of Object.keys(pkg.scripts)) if (/scripts\//.test(pkg.scripts[name])) delete pkg.scripts[name]
text("package.json", JSON.stringify(pkg, null, 2) + "\n")

text(
  "index.html",
  plain("index.html", readFileSync(join(stage, "index.html")))
    .toString("utf8")
    .replace(/<title>[^<]*<\/title>/, "<title>A bot on Communist Capitalism</title>")
    .replace(/(<meta name="description" content=")[^"]*(")/, "$1A bot that trades on calls made on X and pays the caller a share of the profit.$2")
)
text(".gitignore", readFileSync(join(stage, ".gitignore"), "utf8").trimEnd() + "\n\n# Left by update-bot.mjs for a merge by hand; delete after.\n.template-new/\n")

// A test address in place of ours, in the steps and in the template.
const TEXT = /\.(md|mjs|js|ts|tsx|json|html|css|svg)$|^\.gitignore$/
const swap = (body) => body.split(SITE).join(base).split(API).join(api)
if (base !== SITE || api !== API) for (const path of walk(stage)) if (TEXT.test(path)) writeFileSync(path, swap(readFileSync(path, "utf8")))

// Nothing of ours may be in it.
const ours = { ...JSON.parse(readFileSync("scripts/ours.json", "utf8")).addresses }
const live = JSON.parse(readFileSync("policy.json", "utf8")).constants
Object.assign(ours, { "policy AGENT_ADDRESS": live.AGENT_ADDRESS, "policy BOT": live.BOT, "policy TREASURY": live.TREASURY, "openapps.json appId": JSON.parse(readFileSync("openapps.json", "utf8")).appId })
for (const path of walk(stage)) {
  const body = readFileSync(path, "latin1")
  for (const [what, value] of Object.entries(ours)) must(!body.includes(value), `our ${what} (${value}) is in the template at ${path.slice(stage.length + 1)}`)
}

// The version file: the version, the change list, and each file's hash, so a bot can tell what it edited.
const { changes } = JSON.parse(readFileSync("template/changes.json", "utf8"))
const version = changes.at(-1).version
must(changes.every((change, i) => change.version === i + 1 && typeof change.summary === "string" && typeof change.urgent === "boolean" && typeof change.approve === "boolean"), "template/changes.json: versions must count up from 1, each with summary, urgent and approve")
const names = walk(stage).map((path) => path.slice(stage.length + 1).split("\\").join("/")).sort()
const hashes = Object.fromEntries(names.map((name) => [name, sha256(plain(name, readFileSync(join(stage, name))))]))
const versionFile = JSON.stringify({ version, source: base, changes, files: hashes }, null, 2) + "\n"
text("template.json", versionFile)

for (const name of names) must(Buffer.byteLength(name) <= 100, `template path too long: ${name}`)
const archive = tar(new Map([...names, "template.json"].sort().map((name) => [name, readFileSync(join(stage, name))])))

const dest = outDir || "dist"
mkdirSync(dest, { recursive: true })
writeFileSync(join(dest, "create-bot.md"), swap(readFileSync("create-bot/create-bot.md", "utf8")))
cpSync("create-bot/oa.mjs", join(dest, "oa.mjs"))
writeFileSync(join(dest, "bot-template.tgz"), archive)
writeFileSync(join(dest, "template.json"), versionFile)
rmSync(stage, { recursive: true, force: true })
console.log(`bot template v${version}: ${names.length + 1} files -> ${join(dest, "bot-template.tgz")}${outDir ? (open ? "" : " (create-a-bot is closed: nothing published)") : ""}`)

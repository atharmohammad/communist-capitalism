// Publishes the create-a-bot files with the site: create-bot.md, oa.mjs and bot-template.tgz.
// It does nothing while CREATE_OPEN in src/lib/create-open.ts is false, so the live site serves none of them.
// The template is this app's own source with the platform-only parts left out and the
// files under template/ laid over it. `npm run build` runs this after the site is built.
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { gzipSync } from "node:zlib"

if (!/CREATE_OPEN = true/.test(readFileSync("src/lib/create-open.ts", "utf8"))) {
  for (const name of ["create-bot.md", "oa.mjs", "bot-template.tgz"]) rmSync(join("dist", name), { force: true })
  console.log("create-a-bot is closed: steps and template not published")
  process.exit(0)
}

// What a bot's app needs from this source. Anything not named here stays out.
const TOP = [".gitignore", "DESIGN.md", "components.json", "index.html", "package.json", "package-lock.json", "tsconfig.json", "tsconfig.app.json", "tsconfig.node.json", "vite.config.ts", "public/favicon.svg"]
const walk = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => (entry.isDirectory() ? walk(join(dir, entry.name)) : [join(dir, entry.name)]))
const files = [...TOP.filter((path) => existsSync(path)), ...walk("src"), ...walk("functions").filter((path) => path !== join("functions", "wallet.ts"))]

const stage = mkdtempSync(join(tmpdir(), "bot-template-"))
const put = (from, to) => {
  mkdirSync(dirname(join(stage, to)), { recursive: true })
  cpSync(from, join(stage, to))
}
for (const path of files) put(path, path)
put("template/OPENAPPS.md", "OPENAPPS.md")
put("template/mode.ts", "src/lib/mode.ts")
put("template/setup-bot.mjs", "setup-bot.mjs")

// The bot's rules: this app's rules without the parts only the platform has
// (people's profiles, the handle list and Connect X).
const PLATFORM_API = readFileSync("functions/lib/calls.ts", "utf8").match(/PLATFORM_API = "([^"]+)"/)[1]
const policy = JSON.parse(readFileSync("policy.json", "utf8"))
delete policy["profiles/$userId"]
delete policy["handles/$handle"]
delete policy.auth?.connections
// The wallet lookup is Shill Me's own route; a bot calls it, so its functions may reach this app's API address.
delete policy.functions.wallet
for (const egress of policy.boundaries.egress) egress.allow.push(new URL(PLATFORM_API).hostname)
policy.constants.AGENT_ADDRESS = "SET_BY_SETUP_BOT"
writeFileSync(join(stage, "policy.template.json"), JSON.stringify(policy, null, 2) + "\n")

// The template builds only its site: the packer is not part of it.
const pkg = JSON.parse(readFileSync(join(stage, "package.json"), "utf8"))
pkg.scripts.build = pkg.scripts.build.replace(" && node scripts/pack-template.mjs", "")
writeFileSync(join(stage, "package.json"), JSON.stringify(pkg, null, 2) + "\n")

const html = readFileSync(join(stage, "index.html"), "utf8")
writeFileSync(
  join(stage, "index.html"),
  html
    .replace(/<title>[^<]*<\/title>/, "<title>A bot on Shill Me</title>")
    .replace(/(<meta name="description" content=")[^"]*(")/, "$1A bot that trades on calls made on X and pays the caller a share of the profit.$2")
)

// A plain tar written here, so the build needs no outside tool.
const field = (value, size) => Buffer.from(value.padEnd(size, "\0").slice(0, size), "latin1")
const octal = (n, size) => field(n.toString(8).padStart(size - 1, "0"), size)
const blocks = []
for (const path of walk(stage).sort()) {
  const name = path.slice(stage.length + 1).split("\\").join("/")
  if (Buffer.byteLength(name) > 100) throw new Error(`template path too long: ${name}`)
  const body = readFileSync(path)
  const head = Buffer.concat([field(name, 100), octal(0o644, 8), octal(0, 8), octal(0, 8), octal(body.length, 12), octal(0, 12), Buffer.alloc(8, " "), field("0", 1), field("", 100), field("ustar", 6), field("00", 2), field("", 247)])
  octal(head.reduce((sum, byte) => sum + byte, 0), 7).copy(head, 148)
  blocks.push(head, body, Buffer.alloc((512 - (body.length % 512)) % 512))
}
blocks.push(Buffer.alloc(1024))
const out = join("dist", "bot-template.tgz")
if (!existsSync("dist")) mkdirSync("dist")
cpSync("create-bot/create-bot.md", join("dist", "create-bot.md"))
cpSync("create-bot/oa.mjs", join("dist", "oa.mjs"))
writeFileSync(out, gzipSync(Buffer.concat(blocks), { level: 9 }))
rmSync(stage, { recursive: true, force: true })
console.log(`bot template: ${files.length + 3} files -> ${out}`)

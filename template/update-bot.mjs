// Checks for, and applies, a newer version of the Communist Capitalism bot template. See docs/updates.md.
//   node update-bot.mjs --check            reads the published version file; changes nothing
//   node update-bot.mjs --apply            brings this bot to the published version
//   ... --from <address | folder>          read from there instead of the address in template.json
// It never changes this bot's own values (its agent, BOT, TREASURY, the caller's share),
// docs/style.md, or any file this bot's creator or agent edited.
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { OWN_FILES, appIdOf, fit, plain, rulesOnly, same, sha256, untar, withAppId } from "./bot-lib.mjs"

const args = process.argv.slice(2)
const mode = args.includes("--apply") ? "apply" : args.includes("--check") ? "check" : null
const done = (code, out) => {
  console.log(JSON.stringify(out, null, 2))
  process.exit(code)
}
if (!mode) done(2, { ok: false, error: "usage: node update-bot.mjs --check | --apply [--from <address | folder>]" })
if (!existsSync("template.json")) done(1, { ok: false, error: "template.json is missing: this folder was not made from the Communist Capitalism bot template." })

const readJson = (path) => JSON.parse(readFileSync(path, "utf8"))
const installed = readJson("template.json")
const from = (args.includes("--from") ? args[args.indexOf("--from") + 1] : installed.source || "").replace(/\/$/, "")
if (!from) done(1, { ok: false, error: "template.json names no source and --from was not given." })
const remote = /^https:\/\//.test(from)
if (!remote && /^[a-z]+:\/\//i.test(from)) done(1, { ok: false, error: "The source must be an https address or a folder." })

async function fetchFile(name) {
  if (!remote) return readFileSync(join(from, name))
  const res = await fetch(`${from}/${name}`, { signal: AbortSignal.timeout(60_000), redirect: "error" })
  if (!res.ok) throw new Error(`${name}: the source answered ${res.status}`)
  return Buffer.from(await res.arrayBuffer())
}

let latest
try {
  latest = JSON.parse((await fetchFile("template.json")).toString("utf8"))
} catch (error) {
  done(1, { ok: false, error: `Could not read the published version: ${error.message}. Try again tomorrow; nothing changed.` })
}
if (!Number.isInteger(latest.version) || !Array.isArray(latest.changes) || typeof latest.files !== "object") done(1, { ok: false, error: "The published version file is not in the shape this script knows. Nothing changed." })

const between = latest.changes.filter((change) => change.version > installed.version && change.version <= latest.version)
const summary = {
  installed: installed.version,
  latest: latest.version,
  newer: latest.version > installed.version,
  urgent: between.some((change) => change.urgent === true),
  changes: between,
}
if (mode === "check" || !summary.newer) done(0, { ok: true, ...summary })

// --- apply ---
const files = untar(await fetchFile("bot-template.tgz"))
// The archive must be the one the version file describes, file for file.
for (const [path, hash] of Object.entries(latest.files)) {
  if (!files.has(path) || sha256(plain(path, files.get(path))) !== hash) done(1, { ok: false, error: `The template archive does not match its version file at ${path}. Nothing changed.` })
}
for (const path of files.keys()) if (!(path in latest.files) && path !== "template.json") done(1, { ok: false, error: `The template archive holds a file its version file does not list: ${path}. Nothing changed.` })

const write = (path, body) => {
  mkdirSync(dirname(path) || ".", { recursive: true })
  writeFileSync(path, body)
}
const report = { updated: [], added: [], removed: [], kept: [], policy: "same" }
const ownId = existsSync("index.html") ? appIdOf(readFileSync("index.html", "utf8")) : ""
const fitted = (path, body) => (path === "index.html" ? Buffer.from(withAppId(body.toString("utf8"), ownId)) : body)

for (const [path, body] of files) {
  if (OWN_FILES.includes(path)) continue
  const was = installed.files?.[path]
  const next = latest.files[path]
  if (!existsSync(path)) {
    // A file this bot removed on purpose stays removed; a file new in this version is added.
    if (was) report.kept.push(path + " (removed here)")
    else {
      write(path, fitted(path, body))
      report.added.push(path)
    }
    continue
  }
  const now = sha256(plain(path, readFileSync(path)))
  if (now === next) continue
  if (was && now === was) {
    write(path, fitted(path, body))
    report.updated.push(path)
  } else {
    write(join(".template-new", path), body)
    report.kept.push(path)
  }
}
// A file the template dropped goes too, unless this bot changed it.
for (const [path, was] of Object.entries(installed.files ?? {})) {
  if (path in latest.files || OWN_FILES.includes(path) || !existsSync(path)) continue
  if (sha256(plain(path, readFileSync(path))) === was) {
    rmSync(path)
    report.removed.push(path)
  } else report.kept.push(path + " (dropped by the template, edited here)")
}
// docs/style.md is the creator's: only ever added when missing.
if (files.has("docs/style.md") && !existsSync("docs/style.md")) write("docs/style.md", files.get("docs/style.md"))

// The rules. This bot's own values are laid over the new template; rules this bot edited are left alone.
const configPath = ["openapps.json", "bounded.json"].find((path) => existsSync(path))
const policyPath = (configPath && readJson(configPath).policy) || "policy.json"
const base = readJson("policy.template.json")
const next = JSON.parse(files.get("policy.template.json").toString("utf8"))
const own = readJson(policyPath)
const rulesChanged = !same(rulesOnly(base), rulesOnly(next))
if (rulesChanged) {
  if (same(own, fit(base, own))) {
    writeFileSync(policyPath, JSON.stringify(fit(next, own), null, 2) + "\n")
    report.policy = "updated"
  } else {
    write(join(".template-new", "policy.template.json"), files.get("policy.template.json"))
    report.policy = "kept"
  }
}
if (report.policy !== "kept") writeFileSync("policy.template.json", files.get("policy.template.json"))

// What the creator must approve: rules, constants, payouts, who may act, and the agent's own instructions.
const RULES = (path) => path === "OPENAPPS.md" || path.startsWith("docs/") || path.startsWith("agent/") || path.startsWith("policy-tests/")
const touched = [...report.updated, ...report.added, ...report.removed, ...report.kept.map((path) => path.split(" ")[0])]
const reasons = []
if (rulesChanged) reasons.push("The data rules change (policy.json): what may be written, paid or moved, and by whom.")
const guides = touched.filter(RULES)
if (guides.length) reasons.push(`The agent's instructions change: ${guides.join(", ")}.`)
const approveLines = between.filter((change) => change.approve === true).map((change) => `Version ${change.version}: ${change.approveLine || change.summary}`)
if (approveLines.length && !reasons.length) reasons.push("The change list marks this version for the creator's approval.")

// Remember the new version. Files kept as edited stay marked as edited: their listed hash is the template's.
writeFileSync("template.json", JSON.stringify({ ...latest, source: installed.source ?? latest.source }, null, 2) + "\n")
if (existsSync(".template-new") && !readdirSync(".template-new").length) rmSync(".template-new", { recursive: true })

done(0, {
  ok: true,
  ...summary,
  ...report,
  needsCreator: reasons.length > 0,
  reasons,
  approveLines,
  next: [
    report.kept.length || report.policy === "kept" ? "Merge by hand what is in .template-new/, keep this bot's edits, then delete .template-new/." : null,
    "Run node check-bot.mjs, npm ci --legacy-peer-deps, npm run build, and the policy tests.",
    reasons.length ? "Ask the creator with approveLines and reasons in plain words. Publish only after they approve." : "Nothing here needs the creator: test, then publish.",
  ].filter(Boolean),
})

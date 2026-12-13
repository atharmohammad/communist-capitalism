// Shared by setup-bot.mjs, check-bot.mjs and update-bot.mjs. Plain Node, no packages.
import { createHash } from "node:crypto"
import { gunzipSync, gzipSync } from "node:zlib"

const ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz"

export function b58encode(bytes) {
  let n = 0n
  for (const byte of bytes) n = (n << 8n) + BigInt(byte)
  let out = ""
  while (n > 0n) {
    out = ALPHABET[Number(n % 58n)] + out
    n /= 58n
  }
  for (const byte of bytes) {
    if (byte !== 0) break
    out = "1" + out
  }
  return out
}

export function b58decode(text) {
  if (typeof text !== "string" || !text) return null
  let n = 0n
  for (const char of text) {
    const at = ALPHABET.indexOf(char)
    if (at < 0) return null
    n = n * 58n + BigInt(at)
  }
  const bytes = []
  while (n > 0n) {
    bytes.unshift(Number(n & 255n))
    n >>= 8n
  }
  for (const char of text) {
    if (char !== "1") break
    bytes.unshift(0)
  }
  return Uint8Array.from(bytes)
}

/** A Solana address: 32 bytes in base58. */
export const isAddress = (text) => b58decode(text)?.length === 32

export const sha256 = (data) => createHash("sha256").update(data).digest("hex")

/** The constants that are each bot's own. An update never changes them. */
export const OWN_CONSTANTS = ["AGENT_ADDRESS", "AGENT_ADDRESS_BOUND", "BOT", "TREASURY", "TREASURY_CHECKED", "CALLER_SHARE_BPS"]
/** What says who may change the app stays the app's own. */
export const OWN_KEYS = ["oapp", "build", "access", "governance", "openApps"]
/** Files that are the creator's own, or made for this one app: never taken from a template. */
export const OWN_FILES = ["docs/style.md", "openapps.json", "bounded.json", "policy.json", "template.json", "policy.template.json", "setup-bot.mjs"]

/** The template's rules with this bot's own values laid over them. Constants the bot added itself are kept too. */
export function fit(template, own) {
  const policy = structuredClone(template)
  const mine = own.constants ?? {}
  policy.constants = { ...policy.constants }
  for (const [name, value] of Object.entries(mine)) {
    if (OWN_CONSTANTS.includes(name) || !(name in (template.constants ?? {}))) policy.constants[name] = value
  }
  for (const key of OWN_KEYS) {
    if (own[key] !== undefined) policy[key] = own[key]
    else delete policy[key]
  }
  return policy
}

/** A policy with every own value taken out, to compare rules alone. */
export function rulesOnly(policy) {
  const copy = structuredClone(policy)
  for (const key of OWN_KEYS) delete copy[key]
  copy.constants = { ...copy.constants }
  for (const name of OWN_CONSTANTS) delete copy.constants[name]
  return copy
}

export const same = (a, b) => JSON.stringify(sort(a)) === JSON.stringify(sort(b))
function sort(value) {
  if (Array.isArray(value)) return value.map(sort)
  if (value && typeof value === "object") return Object.fromEntries(Object.keys(value).sort().map((key) => [key, sort(value[key])]))
  return value
}

const APP_ID = /(<meta name="bounded-app-id" content=")[^"]*(")/
/** A file as compared between a bot and the template: index.html without the app's own id. */
export const plain = (path, body) => (path === "index.html" ? Buffer.from(body.toString("utf8").replace(APP_ID, "$1$2")) : body)
export const appIdOf = (html) => html.match(/<meta name="bounded-app-id" content="([^"]*)"/)?.[1] ?? ""
export const withAppId = (html, id) => html.replace(APP_ID, `$1${id}$2`)

/** Reads a .tgz made by Communist Capitalism's packer: path -> Buffer. Regular files only; anything else is refused. */
export function untar(gz) {
  const tar = gunzipSync(gz)
  const files = new Map()
  for (let at = 0; at + 512 <= tar.length; ) {
    const head = tar.subarray(at, at + 512)
    if (head.every((byte) => byte === 0)) break
    const name = head.subarray(0, 100).toString("utf8").replace(/\0.*$/, "")
    const size = parseInt(head.subarray(124, 136).toString("latin1").replace(/\0.*$/, "").trim(), 8)
    const type = String.fromCharCode(head[156])
    if ((type !== "0" && type !== "\0") || !Number.isFinite(size)) throw new Error(`not a plain file in the template: ${name}`)
    if (name.startsWith("/") || name.split("/").includes("..") || name.includes("\\")) throw new Error(`unsafe path in the template: ${name}`)
    files.set(name, Buffer.from(tar.subarray(at + 512, at + 512 + size)))
    at += 512 + Math.ceil(size / 512) * 512
  }
  return files
}

/** Writes a .tgz of plain files (path -> Buffer), with no outside tool. */
export function tar(files) {
  const field = (value, size) => Buffer.from(value.padEnd(size, "\0").slice(0, size), "latin1")
  const octal = (n, size) => field(n.toString(8).padStart(size - 1, "0"), size)
  const blocks = []
  for (const [name, body] of files) {
    const head = Buffer.concat([field(name, 100), octal(0o644, 8), octal(0, 8), octal(0, 8), octal(body.length, 12), octal(0, 12), Buffer.alloc(8, " "), field("0", 1), field("", 100), field("ustar", 6), field("00", 2), field("", 247)])
    octal(head.reduce((sum, byte) => sum + byte, 0), 7).copy(head, 148)
    blocks.push(head, body, Buffer.alloc((512 - (body.length % 512)) % 512))
  }
  blocks.push(Buffer.alloc(1024))
  return gzipSync(Buffer.concat(blocks), { level: 9 })
}

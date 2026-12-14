// Draws a call's win picture and uploads it to X, ready to attach to the reply at the close.
// Run it on the agent's computer, after the close is written and before the reply is posted:
//   node scripts/win-card.mjs <app id> <callId>
// It prints one JSON line: { ok, mediaId, url, drawMs, cardMs, uploadMs, totalMs }.
// Post the reply once, with mediaIds [mediaId]. If ok is false, post the text alone: never a link in its place.
// It writes nothing but the picture file the `card` function always saves, and posts nothing.
import { execFileSync } from "node:child_process"

const [appId, callId] = process.argv.slice(2)
if (!appId || !/^[A-Za-z0-9_-]{1,64}$/.test(callId ?? "")) {
  console.log(JSON.stringify({ ok: false, error: "usage: node scripts/win-card.mjs <app id> <callId>" }))
  process.exit(1)
}
const self = (process.env.BOUNDED_SELF ?? "").replace(/\/$/, "")
const token = process.env.BOUNDED_RUN_TOKEN ?? ""

/** The first value under `key`, wherever the CLI's answer nests it. */
function find(value, key) {
  if (!value || typeof value !== "object") return undefined
  if (key in value) return value[key]
  for (const inner of Object.values(value)) {
    const hit = find(inner, key)
    if (hit !== undefined) return hit
  }
  return undefined
}

const started = Date.now()
try {
  const out = execFileSync("openapps", ["functions", "invoke", "card", "--app-id", appId, "--data", JSON.stringify({ callId }), "--idempotency-key", `card-${callId}-${started}`, "--json"], { encoding: "utf8", maxBuffer: 16 * 1024 * 1024 })
  const answer = JSON.parse(out)
  const dataBase64 = find(answer, "dataBase64")
  if (typeof dataBase64 !== "string" || !dataBase64) throw new Error("the card function answered no picture: " + String(find(answer, "error") ?? "unknown"))
  const cardMs = Date.now() - started
  const res = await fetch(`${self}/x-media`, { method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: JSON.stringify({ dataBase64 }) })
  const body = await res.json().catch(() => ({}))
  const mediaId = find(body, "mediaId")
  if (!res.ok || !mediaId) throw new Error("upload refused: " + String(find(body, "error") ?? res.status))
  console.log(JSON.stringify({ ok: true, mediaId: String(mediaId), url: find(answer, "url") ?? null, drawMs: find(answer, "drawMs") ?? null, cardMs, uploadMs: Date.now() - started - cardMs, totalMs: Date.now() - started }))
} catch (error) {
  console.log(JSON.stringify({ ok: false, error: String(error?.message ?? error).slice(0, 300), totalMs: Date.now() - started }))
  process.exit(1)
}

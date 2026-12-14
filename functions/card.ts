// The receipt picture a shared call shows on X.
// card({ callId }) draws that call as a receipt (who called what and how it went)
// and saves it as the public picture file cards/<callId>. The plain one, for a call with nothing to show yet,
// ships with the site as /card-pot.png. It reads only records anyone can already read on the site.
// Every number on it comes from the records: the gain is the trade's own. It never says points or a share of the pot
// (the creator's rule, 2026-12-14): those live on the call's page. It also answers the picture itself (`dataBase64`),
// so the agent attaches it to the reply at the close without fetching it again: draw first, post once.

import { Canvas, type Rgb } from "./lib/png"

const W = 1200
const H = 630
const PALETTE: Rgb[] = [
  [28, 26, 23], // 0 ink, the backdrop
  [246, 242, 233], // 1 paper
  [41, 37, 33], // 2 print
  [122, 114, 101], // 3 faded print
  [24, 110, 78], // 4 green
  [176, 58, 46], // 5 red
  [205, 198, 183], // 6 perforation
]
const [INK, PAPER, PRINT, FADED, GREEN, RED, PERF] = [0, 1, 2, 3, 4, 5, 6]

const money = (value: number) => "$" + Math.abs(value).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })

function span(seconds: number): string {
  const minutes = Math.max(1, Math.round(seconds / 60))
  if (minutes < 90) return minutes + (minutes === 1 ? " MINUTE" : " MINUTES")
  const hours = Math.round(seconds / 3600)
  if (hours < 48) return hours + (hours === 1 ? " HOUR" : " HOURS")
  const days = Math.round(seconds / 86400)
  return days + " DAYS"
}

function moved(trade: any): string | null {
  const exit = trade.exitPrice ?? trade.lastPrice
  if (!exit || !trade.entryPrice) return null
  let pct = ((exit - trade.entryPrice) / trade.entryPrice) * 100
  if (trade.direction === "short") pct = -pct
  const took = trade.closedAt && trade.openedAt ? " IN " + span(trade.closedAt - trade.openedAt) : ""
  return (pct >= 0 ? "UP " : "DOWN ") + Math.abs(pct).toFixed(1) + "%" + took
}

type Lines = { over: string; head: string; label: string; big: string; bigColour: number; under: string }

/** What a closed trade returned on its stake, in percent. */
function gainPct(trade: any): number | null {
  if (typeof trade?.gainPct === "number") return trade.gainPct
  const stake = Number(trade?.marginUsd ?? trade?.sizeUsd)
  const pnl = Number(trade?.pnlUsd)
  return stake > 0 && Number.isFinite(pnl) ? (pnl / stake) * 100 : null
}

const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/"

/** The picture's bytes as base64, written out by hand so it runs the same wherever the function does. */
function base64(bytes: Uint8Array): string {
  let out = ""
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i]
    const b = i + 1 < bytes.length ? bytes[i + 1] : 0
    const c = i + 2 < bytes.length ? bytes[i + 2] : 0
    out += B64[a >> 2] + B64[((a & 3) << 4) | (b >> 4)] + (i + 1 < bytes.length ? B64[((b & 15) << 2) | (c >> 6)] : "=") + (i + 2 < bytes.length ? B64[c & 63] : "=")
  }
  return out
}

function linesFor(call: any, trade: any, bot: string): Lines {
  const token = "$" + String(call.token ?? "").replace(/^\$/, "")
  const direction = call.direction === "short" ? "SHORT" : "LONG"
  const over = `@${call.handle} TOLD @${bot} TO`
  const head = `${direction} ${token}`
  if (trade?.status === "closed") {
    const gain = gainPct(trade)
    const won = Number(trade.pnlUsd ?? 0) > 0
    const big = gain == null ? (won ? "WON" : "LOST") : (gain < 0 ? "-" : "+") + Math.abs(gain).toFixed(1) + "%"
    if (won) return { over, head, label: "IT DID. THE TRADE WON", big, bigColour: GREEN, under: moved(trade) || "" }
    return { over, head, label: "IT DID. THE TRADE LOST", big, bigColour: RED, under: "A LOSS COSTS THE CALLER NOTHING" }
  }
  if (trade?.status === "open") return { over, head, label: "IT DID.", big: "TRADE OPEN", bigColour: GREEN, under: "A WIN GROWS THE CALLER'S SHARE OF THE POT" }
  if (call.status === "dropped") return { over, head, label: "IT LOOKED AT THE NUMBERS", big: "PASSED", bigColour: RED, under: "" }
  return { over, head, label: "THE FUND MANAGER IS", big: "CHECKING", bigColour: PRINT, under: "" }
}

function draw(lines: Lines): Canvas {
  const c = new Canvas(W, H, PALETTE, INK)
  const left = 150
  const width = W - left * 2
  const mid = W / 2
  const inner = width - 110
  c.rect(left, 34, width, H - 68, PAPER)
  c.teeth(left, 34, width, 10, INK, false)
  c.teeth(left, H - 44, width, 10, INK, true)

  c.text("COMMUNIST CAPITALISM", mid, 68, Canvas.fit("COMMUNIST CAPITALISM", inner, 5), PRINT, "center")
  c.dashes(left + 50, 122, width - 100, 3, 14, 10, PERF)

  c.text(lines.over, mid, 146, Canvas.fit(lines.over, inner, 4), FADED, "center")
  const headScale = Canvas.fit(lines.head, inner, 11, 4)
  c.text(lines.head, mid, 196 + (11 - headScale) * 3, headScale, PRINT, "center")
  c.dashes(left + 50, 296, width - 100, 3, 14, 10, PERF)

  c.text(lines.label, mid, 318, Canvas.fit(lines.label, inner, 4), FADED, "center")
  const bigScale = Canvas.fit(lines.big, inner, 16, 5)
  c.text(lines.big, mid, 362 + (16 - bigScale) * 3, bigScale, lines.bigColour, "center")
  if (lines.under) c.text(lines.under, mid, 492, Canvas.fit(lines.under, inner, 4), PRINT, "center")

  c.dashes(left + 50, 538, width - 100, 3, 14, 10, PERF)
  c.text("$100 TO $100,000. TOGETHER.", mid, 554, 3, FADED, "center")
  return c
}

const PLAIN: Lines = { over: "ONE SHARED FUND. ANYONE CAN STEER IT.", head: "$100 TO $100,000", label: "TAG THE FUND MANAGER ON X WITH A TRADE", big: "TOGETHER", bigColour: GREEN, under: "A WIN GROWS YOUR SHARE OF THE POT" }

/** The plain picture's bytes: built into the site as /card-pot.png by scripts/draw-plain-card.ts. */
export const plainCard = () => draw(PLAIN).png()

/**
 * Draws one call's picture and saves it as the public file cards/<callId>. Answers its lasting address.
 * A function can only answer with text, so the picture is a stored file and the call's shareImage points at it.
 * Run it again after a win: the same path is replaced, so the picture shows the result.
 */
export default async function card(args: { callId?: string }, ctx: any) {
  const id = String(args?.callId ?? "")
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(id)) return { ok: false, error: "bad_call_id" }
  const get = (path: string) => ctx.bounded.get(path).catch(() => null)
  const call: any = await get(`calls/${id}`)
  if (!call?.handle || !call?.token) return { ok: false, error: "no_such_call" }
  const [trade, bot]: any[] = await Promise.all([call.tradeId ? get(`trades/${call.tradeId}`) : null, get("bots/official")])
  const started = Date.now()
  const png = await draw(linesFor(call, trade, String(bot?.xHandle || "trycommunist"))).png()
  const drawMs = Date.now() - started
  const saved = await ctx.bounded.setFile(`cards/${id}`, png, { contentType: "image/png" })
  return { ok: true, filePath: saved.filePath, url: saved.url ?? null, drawMs, ms: Date.now() - started, dataBase64: base64(png) }
}

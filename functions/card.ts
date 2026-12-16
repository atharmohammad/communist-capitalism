// The newspaper front page a shared call shows on X (1200x630, flat colours, the pixel font).
// card({ callId }) draws that call (who called what and how it went)
// and saves it as the public picture file cards/<callId>. The plain one, for a call with nothing to show yet,
// ships with the site as /card-pot.png. It reads only records anyone can already read on the site.
// Every number on it comes from the records: the gain is the trade's own. It never says points or a share of the pot
// (the creator's rule, 2026-12-14): those live on the call's page. It also answers the picture itself (`dataBase64`),
// so the agent attaches it to the reply at the close without fetching it again: draw first, post once.

import { Canvas, type Rgb } from "./lib/png"

const W = 1200
const H = 630
const PALETTE: Rgb[] = [
  [24, 22, 20], // 0 ink
  [245, 238, 220], // 1 cream, the page
  [16, 110, 56], // 2 green
  [186, 34, 34], // 3 red
]
const [INK, CREAM, GREEN, RED] = [0, 1, 2, 3]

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

/** What the card says. Everything is upper case, flat, and has no dollar amount, no points and no share. */
export type Front = {
  head: [string, string]
  said: string
  what: string
  box: [string, string, string]
  boxColour: number
  footer: string
}

export function frontFor(call: any, trade: any): Front {
  const token = "$" + String(call.token ?? "").replace(/^\$/, "")
  const said = `@${String(call.handle ?? "").replace(/^@/, "")} SAID`
  const what = `${call.direction === "short" ? "SHORT" : "LONG"} ${token}`
  if (trade?.status === "closed") {
    const gain = gainPct(trade)
    const won = Number(trade.pnlUsd ?? 0) > 0
    const rounded = gain == null ? null : Math.abs(gain).toFixed(1)
    const big = rounded == null ? (won ? "WON" : "LOST") : (gain! < 0 && Number(rounded) > 0 ? "-" : gain! > 0 && Number(rounded) > 0 ? "+" : "") + rounded + "%"
    if (won) return { head: ["COMRADE", "WAS RIGHT"], said, what, box: ["CLOSED", big, "GREEN"], boxColour: GREEN, footer: "BOT DECLINES TO COMMENT." }
    return { head: ["COMRADE", "WAS WRONG"], said, what, box: ["CLOSED", big, "RED"], boxColour: RED, footer: "A LOSS COSTS THE CALLER NOTHING." }
  }
  if (trade?.status === "open") return { head: ["TRADE", "OPEN"], said, what, box: ["NOW", "LIVE", "STILL OPEN"], boxColour: INK, footer: "THE BOT PUT THE FUND'S MONEY ON IT." }
  if (call.status === "dropped") return { head: ["BOT", "PASSED"], said, what, box: ["NO TRADE", "PASS", "NOT TODAY"], boxColour: INK, footer: "THE FUND KEEPS ITS CASH." }
  return { head: ["BOT IS", "CHECKING"], said, what, box: ["VERDICT", "SOON", "STAND BY"], boxColour: INK, footer: "THE BOT IS READING THE NUMBERS." }
}

/** A newspaper front page: ink bar, two-line headline, a solid result box, one line at the foot. */
export function draw(front: Front): Canvas {
  const c = new Canvas(W, H, PALETTE, CREAM)
  const margin = 48
  const bar = 76
  c.rect(0, 0, W, bar, INK)
  c.text("THE PEOPLE'S TICKER", margin, 20, 5, CREAM, "left")
  c.text("COST TO CALL: $0", W - margin, 20, 5, CREAM, "right")

  // right: the result box, about a third of the width
  const boxW = 340
  const boxX = W - margin - boxW
  const boxY = 108
  const boxH = 396
  const pad = 22
  const inner = boxW - pad * 2
  c.rect(boxX, boxY, boxW, boxH, front.boxColour)
  const top = Canvas.fit(front.box[0], inner, 6, 4)
  c.text(front.box[0], boxX + boxW / 2, boxY + 34, top, CREAM, "center")
  c.rect(boxX + pad, boxY + 34 + 7 * 6 + 18, inner, 4, CREAM)
  const bigScale = Canvas.fit(front.box[1], inner, 11, 4)
  c.text(front.box[1], boxX + boxW / 2, boxY + boxH / 2 - (7 * bigScale) / 2, bigScale, CREAM, "center")
  c.rect(boxX + pad, boxY + boxH - 34 - 7 * 6 - 22, inner, 4, CREAM)
  const low = Canvas.fit(front.box[2], inner, 6, 4)
  c.text(front.box[2], boxX + boxW / 2, boxY + boxH - 34 - 7 * low, low, CREAM, "center")

  // left: the headline, then who said what
  const leftW = boxX - 32 - margin
  const longest = front.head[0].length > front.head[1].length ? front.head[0] : front.head[1]
  // 13 at most, so the two lines under the headline always clear the rule at the foot
  const S = Canvas.fit(longest, leftW, 13, 6)
  let y = boxY
  for (const line of front.head) {
    c.text(line, margin, y, S, INK, "left")
    y += 7 * S + 2 * S
  }
  y += 4
  c.rect(margin, y, leftW, 6, INK)
  y += 6 + 30
  const sub = Math.min(Canvas.fit(front.said, leftW, 7, 3), Canvas.fit(front.what, leftW, 7, 3))
  c.text(front.said, margin, y, sub, INK, "left")
  c.text(front.what, margin, y + 7 * sub + 20, sub, INK, "left")

  // the foot
  c.rect(margin, 530, W - margin * 2, 6, INK)
  c.text(front.footer, margin, 562, Canvas.fit(front.footer, W - margin * 2, 5, 4), INK, "left")
  return c
}

const PLAIN: Front = {
  head: ["$100 TO", "$100,000"],
  said: "ONE SHARED FUND",
  what: "ANYONE CAN STEER IT",
  box: ["JOIN", "FREE", "TAG THE BOT"],
  boxColour: INK,
  footer: "A WIN GROWS YOUR SHARE OF THE POT.",
}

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
  const trade: any = call.tradeId ? await get(`trades/${call.tradeId}`) : null
  const started = Date.now()
  const png = await draw(frontFor(call, trade)).png()
  const drawMs = Date.now() - started
  const saved = await ctx.bounded.setFile(`cards/${id}`, png, { contentType: "image/png" })
  return { ok: true, filePath: saved.filePath, url: saved.url ?? null, drawMs, ms: Date.now() - started, dataBase64: base64(png) }
}

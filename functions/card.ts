// The receipt picture a shared call shows on X.
// GET /card/<callId>.png draws that call as a receipt: who called what, and what it paid.
// GET /card/shillme.png is the plain one for a call with nothing to show yet.
// It reads only records anyone can already read on the site, and writes nothing.
// Every number on it comes from the trade's own record: the paid amount is `payoutUsd`, never a guess.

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

function linesFor(call: any, trade: any, bot: string): Lines {
  const token = "$" + String(call.token ?? "").replace(/^\$/, "")
  const direction = call.direction === "short" ? "SHORT" : "LONG"
  const over = `@${call.handle} TOLD @${bot} TO`
  const head = `${direction} ${token}`
  if (trade?.status === "closed" && Number(trade.payoutUsd) > 0) {
    return { over, head, label: "IT DID. PAID THE CALLER", big: money(Number(trade.payoutUsd)), bigColour: GREEN, under: moved(trade) ?? "" }
  }
  if (trade?.status === "closed") {
    const pnl = Number(trade.pnlUsd ?? 0)
    return { over, head, label: "IT DID. THE TRADE CLOSED", big: (pnl < 0 ? "-" : "+") + money(pnl), bigColour: pnl < 0 ? RED : GREEN, under: moved(trade) ?? "" }
  }
  if (trade?.status === "open") return { over, head, label: "IT DID.", big: "TRADE OPEN", bigColour: GREEN, under: "PROFIT PAYS THE CALLER HALF" }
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

  c.text("SHILL ME", mid, 68, 5, PRINT, "center")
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
  c.text("SHILLME.OPENAPPS.XYZ", mid, 554, 3, FADED, "center")
  return c
}

const PLAIN: Lines = { over: "TAG THE FUND MANAGER ON X WITH A CALL", head: "SHILL ME A TRADE", label: "IF THE TRADE PROFITS", big: "HALF IS YOURS", bigColour: GREEN, under: "" }

async function picture(lines: Lines, cache: string): Promise<Response> {
  const png = await draw(lines).png()
  return new Response(png as any, { status: 200, headers: { "content-type": "image/png", "cache-control": cache } })
}

export default async function card(req: Request, ctx: any) {
  if (req.method !== "GET" && req.method !== "HEAD") return new Response("method not allowed", { status: 405 })
  const parts = new URL(req.url).pathname.split("/").filter(Boolean)
  const rest = parts[0] === "card" ? parts.slice(1) : parts
  const id = String(rest[0] ?? "").replace(/\.png$/i, "")
  if (rest.length !== 1 || !/^[A-Za-z0-9_-]{1,64}$/.test(id)) return new Response("not found", { status: 404 })
  if (id === "shillme") return picture(PLAIN, "public, max-age=86400")

  const get = (path: string) => ctx.bounded.get(path).catch(() => null)
  const call: any = await get(`calls/${id}`)
  if (!call?.handle || !call?.token) return picture(PLAIN, "public, max-age=300")
  const [trade, bot]: any[] = await Promise.all([call.tradeId ? get(`trades/${call.tradeId}`) : null, get("bots/official")])
  const settled = trade?.status === "closed" || call.status === "dropped"
  return picture(linesFor(call, trade, String(bot?.xHandle || "shillmebot")), settled ? "public, max-age=86400" : "public, max-age=60")
}

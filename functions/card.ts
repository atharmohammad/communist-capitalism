// The receipt picture a shared call shows on X.
// GET /card/<callId>.png draws that call as a receipt: who called what, how it went, and the caller's share of the pot.
// GET /card/pot.png is the plain one for a call with nothing to show yet.
// It reads only records anyone can already read on the site, and writes nothing.
// Every number on it comes from the records: the gain is the trade's own, the share is the caller's score over everyone's.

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

/** What a closed trade returned on its stake, in percent: the number a win adds to its caller's score. */
function gainPct(trade: any): number | null {
  if (typeof trade?.gainPct === "number") return trade.gainPct
  const stake = Number(trade?.marginUsd ?? trade?.sizeUsd)
  const pnl = Number(trade?.pnlUsd)
  return stake > 0 && Number.isFinite(pnl) ? (pnl / stake) * 100 : null
}

/** "@X OWNS 12.4% OF THE POT", or nothing while the caller has no score. */
function owns(handle: string, score: unknown, total: unknown): string {
  const mine = Number(score)
  const all = Number(total)
  if (!(mine > 0) || !(all > 0)) return ""
  return `@${handle} OWNS ${Math.min(100, (mine / all) * 100).toFixed(1)}% OF THE POT`
}

function linesFor(call: any, trade: any, bot: string, share: string): Lines {
  const token = "$" + String(call.token ?? "").replace(/^\$/, "")
  const direction = call.direction === "short" ? "SHORT" : "LONG"
  const over = `@${call.handle} TOLD @${bot} TO`
  const head = `${direction} ${token}`
  if (trade?.status === "closed") {
    const gain = gainPct(trade)
    const won = Number(trade.pnlUsd ?? 0) > 0
    const big = gain == null ? (won ? "WON" : "LOST") : (gain < 0 ? "-" : "+") + Math.abs(gain).toFixed(1) + "%"
    if (won) return { over, head, label: "IT DID. THE TRADE WON", big, bigColour: GREEN, under: share || moved(trade) || "" }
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
  // "shillme" is the plain card's old name, kept for links shared before the rename.
  if (id === "pot" || id === "shillme") return picture(PLAIN, "public, max-age=86400")

  const get = (path: string) => ctx.bounded.get(path).catch(() => null)
  const call: any = await get(`calls/${id}`)
  if (!call?.handle || !call?.token) return picture(PLAIN, "public, max-age=300")
  const [trade, bot, caller, stats]: any[] = await Promise.all([
    call.tradeId ? get(`trades/${call.tradeId}`) : null,
    get("bots/official"),
    get(`callers/${call.handle}`),
    get("stats/official"),
  ])
  // A share moves with every win anyone makes, so a card that shows one is kept for minutes, not a day.
  const share = owns(String(call.handle), caller?.score, stats?.score)
  const settled = (trade?.status === "closed" && !share) || call.status === "dropped"
  return picture(linesFor(call, trade, String(bot?.xHandle || "trycommunist"), share), settled ? "public, max-age=86400" : share ? "public, max-age=300" : "public, max-age=60")
}

// A caller's paid wins, and the words to share one. Every amount is what the trade's record says was paid.

import { BOT_HANDLE, tradeReturnPct, usd, type Trade } from "@/lib/data"
import { PLATFORM_URL } from "@/lib/mode"

/** Closed trades that paid their caller, newest first. */
export function paidWins(trades: Trade[] | null | undefined): Trade[] {
  return (trades ?? [])
    .filter((t) => t.status === "closed" && (t.payoutUsd ?? 0) > 0)
    .sort((a, b) => (b.closedAt ?? 0) - (a.closedAt ?? 0))
}

function span(seconds: number): string {
  const minutes = Math.max(1, Math.round(seconds / 60))
  if (minutes < 90) return minutes + (minutes === 1 ? " minute" : " minutes")
  const hours = Math.round(seconds / 3600)
  if (hours < 48) return hours + (hours === 1 ? " hour" : " hours")
  return Math.round(seconds / 86400) + " days"
}

/** "Up 5.3% in 6 hours": how the trade moved and how long it ran. */
export function winLine(t: Trade): string {
  const move = tradeReturnPct(t)
  const took = t.closedAt && t.openedAt ? " in " + span(t.closedAt - t.openedAt) : ""
  if (move == null) return took ? "Closed" + took : ""
  return (move >= 0 ? "Up " : "Down ") + Math.abs(move).toFixed(1) + "%" + took
}

/** The page a shared win links to: that call's receipt. */
export function callUrl(callId: string): string {
  return `${PLATFORM_URL}/calls/${callId}`
}

/** The words of the post, which the person can still edit on X. */
export function shareWords(t: Trade, bot?: string | null): string {
  const verb = t.direction === "short" ? "short" : "long"
  return `I told @${bot || BOT_HANDLE} to ${verb} $${String(t.token).replace(/^\$/, "")}. It did. I got paid ${usd(t.payoutUsd)}.`
}

/** Opens X with the post written and the call's page attached. X shows the page as its receipt picture. */
export function shareLink(t: Trade, bot?: string | null): string {
  return `https://x.com/intent/post?text=${encodeURIComponent(shareWords(t, bot))}&url=${encodeURIComponent(callUrl(t.callId))}`
}

/** USDC amounts travel as whole millionths of a dollar. */
export const MICRO = 1_000_000

/** "12.40" typed by a person into millionths, or null when it is not an amount. At most six decimals count. */
export function toMicro(text: string): number | null {
  const clean = text.trim().replace(/^\$/, "").replace(/,/g, "")
  if (!/^(\d+(\.\d*)?|\.\d+)$/.test(clean)) return null
  const [whole, frac = ""] = clean.split(".")
  const micro = Number(whole || "0") * MICRO + Number((frac + "000000").slice(0, 6))
  return Number.isSafeInteger(micro) ? micro : null
}

/** Millionths as dollars for an input box: no trailing zeros past cents. */
export function microToInput(micro: number): string {
  const whole = Math.floor(micro / MICRO)
  const frac = String(micro % MICRO).padStart(6, "0").replace(/0+$/, "")
  return frac.length <= 2 ? `${whole}.${frac.padEnd(2, "0")}` : `${whole}.${frac}`
}

/** Dollars for reading: cents normally, more digits only when the amount has them. */
export function microUsd(micro: number): string {
  const cents = micro % 10_000 === 0
  return "$" + (micro / MICRO).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: cents ? 2 : 6 })
}

const BASE58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz"

/** True when the text is a Solana address: base58 that decodes to exactly 32 bytes. */
export function isSolanaAddress(text: string): boolean {
  if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(text)) return false
  const bytes: number[] = []
  for (const ch of text) {
    let carry = BASE58.indexOf(ch)
    for (let i = 0; i < bytes.length; i++) {
      carry += bytes[i] * 58
      bytes[i] = carry & 0xff
      carry >>= 8
    }
    while (carry > 0) {
      bytes.push(carry & 0xff)
      carry >>= 8
    }
  }
  let zeros = 0
  while (zeros < text.length && text[zeros] === "1") zeros++
  return bytes.length + zeros === 32
}

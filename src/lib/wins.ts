// A caller's winning calls, and the words to share one. Every number is the trade's own record.

import { BOT_HANDLE, tradeReturnPct, type Trade } from "@/lib/data"
import { siteUrl } from "@/lib/mode"
import { gainPct } from "@/lib/shares"

/** Closed trades that won, newest first. */
export function wonTrades(trades: Trade[] | null | undefined): Trade[] {
  return (trades ?? []).filter((t) => t.status === "closed" && (t.pnlUsd ?? 0) > 0).sort((a, b) => (b.closedAt ?? 0) - (a.closedAt ?? 0))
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
  return `${siteUrl()}/calls/${callId}`
}

/** The words of the post, which the person can still edit on X: a short brag with the gain. Points and shares stay on the call's page. */
export function shareWords(t: Trade, bot?: string | null, share?: number | null): string {
  void share
  const verb = t.direction === "short" ? "short" : "long"
  const gain = gainPct(t)
  const won = gain == null ? "It won." : `It won, +${gain.toFixed(1)}%.`
  return `I told @${bot || BOT_HANDLE} to ${verb} $${String(t.token).replace(/^\$/, "")}. ${won}`
}

/**
 * Saves a call's win picture to the person's device. The picture is a public file on another address, so it is read
 * first and handed over as a download; when the browser will not allow that, it opens in a new tab to save from there.
 */
export async function savePicture(url: string, name: string): Promise<void> {
  try {
    const res = await fetch(url, { cache: "no-store" })
    if (!res.ok) throw new Error("no_picture")
    const href = URL.createObjectURL(await res.blob())
    const a = document.createElement("a")
    a.href = href
    a.download = name
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(href), 10_000)
  } catch {
    window.open(url, "_blank", "noopener")
  }
}

/** Opens X with the post written and the call's page attached. X shows the page as its receipt picture. */
export function shareLink(t: Trade, bot?: string | null, share?: number | null): string {
  return `https://x.com/intent/post?text=${encodeURIComponent(shareWords(t, bot, share))}&url=${encodeURIComponent(callUrl(t.callId))}`
}

/** USDC amounts travel as whole millionths of a dollar. */
export const MICRO = 1_000_000

/** Dollars for reading: cents normally, more digits only when the amount has them, so a full balance is named to the last millionth. */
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

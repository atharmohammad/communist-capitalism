// The gate every reply the fund manager writes passes before it is posted on X.
// The voice is the constitution's: one or two short lines, at most one number, always clear whether the call was
// taken or passed, no links, no tags, nothing copied from an address. It checks the form; the joke is the writer's.

// "like" is the quick judge's yes: the fund manager likes the call and is sizing it up. It is never a claim of a trade.
export type ReplyKind = "like" | "yes" | "no" | "win" | "loss"

export const MAX_REPLY_CHARS = 160
/** A take on a call the bot found carries the size and what the caller gets, so it has more room. The link comes on top. */
export const MAX_FOUND_CHARS = 240

/** What goes out on X about a found call: the line, then the caller's post link, which X shows as a quote of that post. */
export const quotePost = (text: string, handle: string, postId: string): string => `${text.trim()} https://x.com/${handle}/status/${postId}`
const MINT = /(?<![A-Za-z0-9])[1-9A-HJ-NP-Za-km-z]{32,44}(?![A-Za-z0-9])/
const LINK = /https?:\/\/|www\.|\b[a-z0-9-]+\.(com|xyz|io|fun|gg|app|net|org|trade|so|ai|co)\b/i
const TOOK = /\b(i'?m in|i am in|in|taken|took|approved)\b/i
const PASSED = /\b(no|nah|nope|pass|passing|denied)\b/i
const BOUGHT = /\b(i'?m in|i am in|we'?re in|count me in|taken|took|bought|buying|approved|filled|entered|opened|aped|longed|shorted|position)\b/i
const LIKES = /\b(like|liking|sizing|size)\b/i
const PROMISE = /\b(guarantee[ds]?|can'?t lose|risk[- ]free|sure thing|will (moon|print|double|10x))\b/i

/** Every number in a reply: "12.4%", "$5", "2x", "3 days" each count once. */
export function numbersIn(text: string): string[] {
  return text.match(/\d[\d,]*(\.\d+)?/g) ?? []
}

/** A score as the bot says it: one decimal (1.74 is "1.7"), two below a tenth (0.04). */
export const scoreWords = (points: number): string => (points >= 0.1 ? points.toFixed(1) : points.toFixed(2))

/**
 * What is wrong with a reply, in plain words; an empty list means it may be posted.
 * A reply at the close is a joke first: short, and one number at most, which can only be the trade's own gain or loss
 * in percent on the stake (`gain`, negative for a loss), read from its record and said to one decimal. No points, no
 * score, no share, no dollar amounts, no sums: those live on the call's page (the creator's rule, 2026-12-14).
 * A win reply never says the caller owns a part of the pot.
 */
export function checkReply(kind: ReplyKind, raw: string, opts: { gain?: number | null; thesisBy?: string | null; callerText?: string | null; found?: { token: string | null; handle: string; sizeUsd?: number | null } | null } = {}): string[] {
  const text = String(raw ?? "").trim()
  const problems: string[] = []
  if (!text) return ["It is empty."]
  // A found call's first post quotes the caller's post (`quotePost` adds the link). The result goes under it, as a reply like any other.
  const quote = kind === "yes" || kind === "no" ? (opts.found ?? null) : null
  const most = quote && kind === "yes" ? MAX_FOUND_CHARS : MAX_REPLY_CHARS
  if (text.length > most) problems.push(`It is ${text.length} characters. One or two short lines: ${most} at most.`)
  if (opts.found) {
    const plain = (s: unknown) => String(s ?? "").toLowerCase().replace(/[^a-z0-9_]/g, " ")
    if (` ${plain(text)} `.includes(` ${plain(opts.found.handle).trim()} `)) problems.push("It names the person. They never asked: roast the trade and name nobody.")
  }
  if (quote && kind === "yes") {
    const size = quote.sizeUsd == null ? null : Number(quote.sizeUsd.toFixed(2))
    const said = text.match(/\$(\d+(?:\.\d+)?)/)
    if (!said || size == null || Number(said[1]) !== size) problems.push(`It does not say the size as recorded${size == null ? " (no size is on record yet)" : `: $${size}`}.`)
    if (!/\bscores?\b/i.test(text) || !/\b(if|when) (it|this|that|the trade) (wins|closes green|works)\b/i.test(text)) problems.push('It does not say the caller scores if it wins ("if it wins", "score").')
    if (!/\basked\b|\bdidn'?t ask\b/i.test(text)) problems.push('It does not say they never asked for this ("never asked").')
  }
  const lines = text.split(/\n+/).filter((line) => line.trim())
  if (lines.length > 2) problems.push("It has more than two lines.")
  if (lines.some((line) => /^\s*([-*•]|\d+[.)])\s/.test(line))) problems.push("It is a list. No lists.")
  const numbers = numbersIn(text)
  if (numbers.length > 1) problems.push(`It has ${numbers.length} numbers (${numbers.join(", ")}). One at most.`)
  if (LINK.test(text)) problems.push("It has a link. No links in a reply.")
  if (/@\w/.test(text)) problems.push("It tags someone. Name a person without the @.")
  if (MINT.test(text)) problems.push("It has an address in it.")
  if (/—/.test(text)) problems.push("It has a long dash.")
  if (PROMISE.test(text)) problems.push("It promises a return.")
  if (kind === "like") {
    if (!LIKES.test(text)) problems.push('It does not say you like the call and are sizing it up ("like", "sizing").')
    if (BOUGHT.test(text)) problems.push("It reads as bought. The quick look buys nothing: like it and size it up, no more.")
    if (/\b(nah|nope|pass|passing|denied)\b/i.test(text)) problems.push("It reads as a pass, and the quick look liked the call.")
  }
  if (kind === "yes") {
    if (!TOOK.test(text)) problems.push('It does not say the call was taken ("I\'m in", "taken", "approved").')
    if (/\b(nah|nope|pass|passing|denied)\b/i.test(text)) problems.push("It reads as a pass, and the call was taken.")
  }
  if (kind === "no") {
    if (!PASSED.test(text)) problems.push('It does not say the call was passed ("no", "nah", "pass").')
    if (/\b(i'?m in|i am in|taken|approved)\b/i.test(text)) problems.push("It reads as taken, and the call was passed.")
  }
  if (kind === "win" || kind === "loss") {
    const gain = opts.gain
    const won = kind === "win"
    if (numbers.length === 1) {
      if (gain == null || !Number.isFinite(gain) || (won ? !(gain > 0) : !(gain < 0))) problems.push(`The trade has no ${won ? "gain" : "loss"} on record yet. Write the close first, or leave the number out.`)
      else if (numbers[0] !== Math.abs(gain).toFixed(1)) problems.push(`The one number at the close is the trade's own ${won ? "gain" : "loss"}, exactly as recorded: ${won ? "+" : "-"}${Math.abs(gain).toFixed(1)}%. Or no number at all.`)
      else if (!new RegExp(numbers[0].replace(".", "\\.") + "\\s?%").test(text)) problems.push("The number is a percent: write it with %.")
    }
    if (/\$\s?\d/.test(text)) problems.push("It has a dollar amount. No sums at the close: those live on the call's page.")
    if (/\b(points?|score[ds]?|share[ds]?)\b/i.test(text)) problems.push("It talks about points, the score or a share. Not in the reply: those live on the call's page.")
    if (/\bown(s|ed|ing)?\b/i.test(text) || /\b(of|in) the pot\b/i.test(text)) problems.push("It says the caller owns part of the pot. Nothing is owned before $100,000.")
  }
  // A few of the caller's own words in quotes are fine; a long run copied from the tag is not.
  const theirs = String(opts.callerText ?? "").toLowerCase().replace(/@\w+/g, " ").split(/\s+/).filter(Boolean)
  const mine = text.toLowerCase().split(/\s+/).filter(Boolean)
  for (let i = 0; i + 6 <= mine.length && theirs.length >= 6; i++) {
    if (theirs.join(" ").includes(mine.slice(i, i + 6).join(" "))) {
      problems.push("It repeats the caller's text. A few of their words at most.")
      break
    }
  }
  return problems
}

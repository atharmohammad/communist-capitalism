// The gate every reply the fund manager writes passes before it is posted on X.
// The voice is the constitution's: one or two short lines, at most one number, always clear whether the call was
// taken or passed, no links, no tags, nothing copied from an address. It checks the form; the joke is the writer's.

// "like" is the quick judge's yes: the fund manager likes the call and is sizing it up. It is never a claim of a trade.
export type ReplyKind = "like" | "yes" | "no" | "win" | "loss"

export const MAX_REPLY_CHARS = 160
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

/**
 * What is wrong with a reply, in plain words; an empty list means it may be posted.
 * `gain` is the closed trade's percent gain on the stake, read from its record: a win reply says it, to one decimal,
 * as the gain, as the points it added to the caller's score, or both (the same number twice counts once).
 * A win reply never says the caller owns a part of the pot: a share is only the share so far, and it moves as others
 * win. `share` is that share in percent; a reply may name it only with the words "so far".
 */
export function checkReply(kind: ReplyKind, raw: string, opts: { gain?: number | null; share?: number | null; thesisBy?: string | null; callerText?: string | null } = {}): string[] {
  const text = String(raw ?? "").trim()
  const problems: string[] = []
  if (!text) return ["It is empty."]
  if (text.length > MAX_REPLY_CHARS) problems.push(`It is ${text.length} characters. One or two short lines: ${MAX_REPLY_CHARS} at most.`)
  const lines = text.split(/\n+/).filter((line) => line.trim())
  if (lines.length > 2) problems.push("It has more than two lines.")
  if (lines.some((line) => /^\s*([-*•]|\d+[.)])\s/.test(line))) problems.push("It is a list. No lists.")
  const numbers = numbersIn(text)
  if (kind !== "win" && numbers.length > 1) problems.push(`It has ${numbers.length} numbers (${numbers.join(", ")}). One at most.`)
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
  if (kind === "win") {
    const gain = opts.gain
    const soFar = /\bso far\b/i.test(text)
    if (gain == null || !(gain > 0)) problems.push("The trade has no gain on record yet. Write the close and the score first, then the reply.")
    else {
      const said = gain.toFixed(1)
      const share = opts.share != null && opts.share > 0 ? (opts.share >= 99.95 ? "100" : opts.share.toFixed(1)) : null
      if (!numbers.includes(said)) problems.push(`A win reply says the gain and the points it added: ${said}, exactly as recorded ("Closed +${said}%. ${said} points on your score.").`)
      const other = [...new Set(numbers)].filter((x) => x !== said)
      if (other.some((x) => !(soFar && x === share))) problems.push(`It has a number that is not the gain (${other.join(", ")}). The gain and its points only; a share only as the share so far, exactly as recorded.`)
    }
    if (/\bown(s|ed|ing)?\b/i.test(text) || (/\b(of|in) the pot\b/i.test(text) && !soFar)) problems.push('It says the caller owns part of the pot. Nothing is owned before $100,000: say the gain and the points, and a share only as "the share so far", which moves as others win.')
  }
  if (kind === "loss" && numbers.length) problems.push("A loss reply carries no sums.")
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

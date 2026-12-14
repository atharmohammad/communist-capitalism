import { scoreWords, checkReply, type ReplyKind } from "./lib/voice"
import { listedHandles } from "./readMentions"

// The gate a reply passes before the fund manager posts it on X. It writes nothing and posts nothing.
// checkReply({ callId, kind, text }): kind is "yes" or "no" for the reply to a call, "win" or "loss" for the reply at its close.
// It answers `ok` and, when not ok, every problem in plain words. Only a reply that comes back ok is posted.
// It also refuses a reply the rules do not allow at all: a call from a handle outside the list while the bot is not
// open, a second reply to the same call, and a win reply that does not say the gain on record or says the caller owns part of the pot.
// A call the quick judge liked already carries its first reply ("I like it, sizing it up"). The agent's reply after
// the closer look is its second and last before the close: "yes" says what was done, "no" says it passed and why in
// one line. The answer then carries `followUp: true`: save that reply as `followReplyId` and `followReplyText`.
export default async function (args: { callId?: string; kind?: string; text?: string; tradeId?: string }, ctx: any) {
  const db = ctx.bounded
  const read = (path: string) => db.get(path).catch(() => null)
  const kind = String(args?.kind ?? "") as ReplyKind
  if (!["yes", "no", "win", "loss"].includes(kind)) return { ok: false, problems: ['kind must be "yes", "no", "win" or "loss".'] }
  const call = await read(`calls/${String(args?.callId ?? "")}`)
  if (!call) return { ok: false, problems: ["There is no call with that id. A reply answers a call."] }
  const text = String(args?.text ?? "").trim()
  const problems: string[] = []
  const bot = await read("bots/official")
  if (bot?.status === "closed" && !listedHandles(bot.note).includes(String(call.handle).toLowerCase())) {
    problems.push("The bot is not open yet and this handle is not on the list. No reply.")
  }
  const closing = kind === "win" || kind === "loss"
  // A call with two trades (two legs of one tweet) gets one reply at each close. `tradeId` says which trade this reply
  // closes; the second trade's reply is kept in the call's second slot.
  const tradeIds = String(call.tradeIds ?? call.tradeId ?? "").split(",").map((id: string) => id.trim()).filter(Boolean)
  const closingId = String(args?.tradeId ?? call.tradeId ?? "")
  const second = closing && tradeIds.length > 1 && closingId === tradeIds[1]
  const closedTrade = closing && closingId ? await read(`trades/${closingId}`) : null
  // Liked by the quick judge: the first reply is posted, and exactly one more may follow the closer look.
  const followUp = !closing && !!call.likedAt
  if (followUp && call.followReplyId) problems.push("This call already has its reply after the closer look.")
  if (followUp && call.status === "liked") problems.push("The call is still liked in the records. Write taken or dropped first, then reply.")
  if (followUp && kind === "no" && text.split(/\n+/).filter((line) => line.trim()).length > 1) problems.push("A no after the closer look is one line: that you pass, and why.")
  if (!closing && !followUp && call.replyId) problems.push("This call already has its reply. One reply per tag.")
  if (closing && tradeIds.length > 1 && !tradeIds.includes(closingId)) problems.push("This call has two trades. Say which one closed: tradeId.")
  if (closing && (second ? call.closeReply2Id : call.closeReplyId)) problems.push("This trade already has its reply at the close.")
  if (closing && (tradeIds.length > 1 ? closedTrade?.status !== "closed" : call.status !== "closed")) problems.push("The trade is not closed in the records yet. Write the close first.")
  let share: number | null = null
  let gain: number | null = null
  let points: number | null = null
  if (kind === "win") {
    const [caller, stats] = await Promise.all([read(`callers/${call.handle}`), read("stats/official")])
    const trade = closedTrade
    share = caller?.score > 0 && stats?.score > 0 ? (caller.score / stats.score) * 100 : null
    gain = trade?.status === "closed" && typeof trade.gainPct === "number" && trade.gainPct > 0 ? trade.gainPct : null
    // The trade's points are hundredths of a percent of the pot, as on chain; the score is said in percent.
    points = trade?.status === "closed" && typeof trade.points === "number" && trade.points > 0 ? trade.points / 100 : null
  }
  problems.push(...checkReply(kind, text, { gain, points, share, thesisBy: call.thesisBy ?? null, callerText: call.text ?? null }))
  return { ok: problems.length === 0, kind, ...(followUp ? { followUp: true } : {}), to: call.handle, replyTo: call.postId, text, ...(second ? { saveAs: "closeReply2Id, closeReply2Text" } : {}), ...(gain != null ? { gainPct: Number(gain.toFixed(1)) } : {}), ...(points != null ? { points: scoreWords(points) } : {}), ...(share != null ? { shareSoFarPct: Number(share.toFixed(1)) } : {}), problems }
}

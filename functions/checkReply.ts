import { checkReply, type ReplyKind } from "./lib/voice"
import { listedHandles } from "./readMentions"

// The gate a reply passes before the fund manager posts it on X. It writes nothing and posts nothing.
// checkReply({ callId, kind, text }): kind is "yes" or "no" for the reply to a call, "win" or "loss" for the reply at its close.
// It answers `ok` and, when not ok, every problem in plain words. Only a reply that comes back ok is posted.
// It also refuses a reply the rules do not allow at all: a call from a handle outside the list while the bot is not
// open, a second reply to the same call, and a win reply whose share is not the one on record.
export default async function (args: { callId?: string; kind?: string; text?: string }, ctx: any) {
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
  if (!closing && call.replyId) problems.push("This call already has its reply. One reply per tag.")
  if (closing && call.closeReplyId) problems.push("This call already has its reply at the close.")
  if (closing && call.status !== "closed") problems.push("The call is not closed in the records yet. Write the close first.")
  let share: number | null = null
  if (kind === "win") {
    const caller = await read(`callers/${call.handle}`)
    const stats = await read("stats/official")
    share = caller?.score > 0 && stats?.score > 0 ? (caller.score / stats.score) * 100 : null
  }
  problems.push(...checkReply(kind, text, { share, thesisBy: call.thesisBy ?? null, callerText: call.text ?? null }))
  return { ok: problems.length === 0, kind, to: call.handle, replyTo: call.postId, text, ...(share != null ? { sharePct: Number(share.toFixed(1)) } : {}), problems }
}

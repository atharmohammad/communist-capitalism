// The post a tag replies to, one hop up. Two lookups at most per tag, and only for a short tag that names no trade or gives no reason:
// the tag's own post (to learn which post it answers) and then that parent. A lookup costs about $0.001 and is
// billed to the app's credits; it is not an X API read, so it does not count in the daily X reads.

export const LOOKUP = "CAP_X_POST_LOOKUP"
/** Tags a day that may use the lookup (two lookups each at most). Past it, a reply tag is read on its own words. */
export const PARENT_READS_PER_DAY = 150
/** A tag's own words, with @handles and links taken out, may be at most this long to count as "take this". */
export const MAX_TAG_CHARS = 140

export type Parent = { id: string; author: string; text: string }

/** One post by id, or "waiting" while the provider has not answered yet, or null when it cannot be had. */
async function lookup(ctx: any, id: string, waitMs = 22_000): Promise<any | "waiting" | null> {
  if (!/^\d{5,25}$/.test(id) || !ctx?.services?.invoke) return null
  let job: any
  try {
    job = await ctx.services.invoke(LOOKUP, { tweet_id: id }, { idempotencyKey: `xpost:${id}:v1` })
  } catch (error: any) {
    // The same lookup already in flight: the next read picks it up.
    return /in_flight/.test(String(error?.message ?? error?.code ?? "")) ? "waiting" : null
  }
  const done = (j: any) => (j?.status === "succeeded" ? (j.result ?? j.answer ?? null) : undefined)
  let got = done(job)
  const until = Date.now() + waitMs
  while (got === undefined && job?.jobId && Date.now() < until) {
    await new Promise((r) => setTimeout(r, 3000))
    try {
      job = await ctx.services.getJob(job.jobId)
    } catch {
      return "waiting"
    }
    if (job?.status === "failed" || job?.status === "attention") return null
    got = done(job)
  }
  if (got === undefined) return "waiting"
  return got && typeof got === "object" ? got : null
}

/**
 * The post `postId` replies to. null: it is not a reply, or its parent cannot be read, or it answers the bot's own post.
 * "waiting": the lookup is still running, leave the tag for the next read.
 */
export async function parentOf(ctx: any, postId: string, ownHandle: string): Promise<Parent | null | "waiting"> {
  const tag = await lookup(ctx, postId)
  if (tag === "waiting") return "waiting"
  const parentId = String(tag?.in_reply_to_status_id_str ?? tag?.reply_to ?? "")
  if (!parentId || parentId === "0" || parentId === "null") return null
  if (String(tag?.in_reply_to_screen_name ?? "").toLowerCase() === ownHandle) return null
  const post = await lookup(ctx, parentId)
  if (post === "waiting") return "waiting"
  const author = String(post?.author?.screen_name ?? "").replace(/^@/, "")
  // `text` is the whole post; `display_text` stops at about 280 characters. The handles a reply carries in front and a
  // picture's link at the end are X's, not the author's words.
  const whole = String(post?.text ?? post?.display_text ?? "").replace(/(\s*https:\/\/t\.co\/\w+)+\s*$/, "")
  const text = (post?.in_reply_to_status_id_str ? whole.replace(/^\s*(@\w+\s+)+/, "") : whole).trim()
  if (!author || !text || author.toLowerCase() === ownHandle) return null
  return { id: parentId, author, text }
}

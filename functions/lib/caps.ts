// The fund manager's own daily caps (UTC days), so a flood of tags cannot drain the credits.
// Every cap fails quiet: past it the reader does less, it never does something riskier.
// X itself charges per tag read and per reply posted; the app's X limits (reads and posts a day) sit above these.

/** Tags from one handle the reader looks at in a day. Past it that handle's tags are skipped unread: no AI, no lookup, no reply. */
export const TAGS_PER_HANDLE_DAY = 15
/** Set replies (asks and drops) the reader posts to one handle in a day. Past it that handle's tags are handled without a reply. */
export const REPLIES_PER_HANDLE_DAY = 15
/** Set replies the reader posts in a day, to everyone together. Past it drops are recorded without a reply. */
export const READER_REPLIES_PER_DAY = 250
/** Market data reads the reader makes in a day. Past it a call is skipped unrecorded. */
export const MARKET_READS_PER_DAY = 400
/** Calls a day the reader hands to the agent to judge. Past it a call that passed the hard rules is dropped and says so. */
export const CALLS_TO_JUDGE_PER_DAY = 100

export const utcDay = () => new Date().toISOString().slice(0, 10)

/**
 * One day's counter, kept at `botstate/<name>-<day>` (only the bot and the agent can read it).
 * `take()` answers false once the cap is reached; otherwise it counts one and answers true.
 * The count is kept in memory through one read of the feed and written after each take.
 */
export function counter(db: any, name: string, cap: number) {
  let day = ""
  let n = 0
  let loading: Promise<void> | null = null
  // One read of the stored count per day, shared by everyone who asks while it is on its way: the quick judge's
  // replies run side by side, and two of them must never both start from the stored number.
  const load = async () => {
    const today = utcDay()
    if (day !== today || !loading) {
      day = today
      loading = db.get(`botstate/${name}-${today}`).catch(() => null).then((doc: any) => void (n = doc?.n ?? 0))
    }
    await loading
  }
  return {
    async left(): Promise<number> {
      await load()
      return Math.max(0, cap - n)
    },
    /** Undo one take: for a tag that has to wait and will be counted again on the next read. */
    async giveBack(): Promise<void> {
      await load()
      if (n > 0) n--
      await db.set(`botstate/${name}-${day}`, { n, updatedAt: Math.floor(Date.now() / 1000) }).catch(() => null)
    },
    async take(): Promise<boolean> {
      await load()
      if (n >= cap) return false
      n++
      await db.set(`botstate/${name}-${day}`, { n, updatedAt: Math.floor(Date.now() / 1000) }).catch(() => null)
      return true
    },
  }
}

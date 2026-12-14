/**
 * A call's text the way the person typed it. X rewrites a cashtag picked from its token list: "$ETCHY" comes back as
 * "solana:<address>", and the address is added again at the end, sometimes on a line of its own. This puts the
 * cashtag back and drops the added address. An address the person pasted themselves, with no name for the token
 * anywhere else, is shown as the token's name. The stored text is never changed: this is only how it is shown.
 */
const ADDRESS = /[1-9A-HJ-NP-Za-km-z]{32,44}/g
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")

export function typedText(text: string | null | undefined, tokens: { mint?: string | null; token?: string | null }[] = []): string {
  if (!text) return ""
  let words = text
  const known = tokens.filter((t) => t.mint && t.token && !String(t.mint).startsWith("perp:")) as { mint: string; token: string }[]
  // Addresses X stuck on the end go first, while the token is named somewhere else in the text.
  for (let again = true; again; ) {
    again = false
    for (const { mint, token } of known) {
      const tail = new RegExp(`\\s*${escape(mint)}\\s*$`)
      if (!tail.test(words)) continue
      const rest = words.replace(tail, "")
      const name = token.replace(/^\$/, "")
      const named = rest.includes(mint) || new RegExp(`(^|[^A-Za-z0-9])\\$?${escape(name)}($|[^A-Za-z0-9])`, "i").test(rest)
      if (named) {
        words = rest
        again = true
      }
    }
  }
  for (const { mint, token } of known) {
    const name = token.replace(/^\$/, "")
    words = words.split(`solana:${mint}`).join(`$${name}`).split(mint).join(name)
  }
  words = words.replace(/\bsolana:(?=[1-9A-HJ-NP-Za-km-z]{32,44})/g, "")
  words = words.replace(ADDRESS, (addr) => `${addr.slice(0, 4)}…${addr.slice(-4)}`)
  // The bot's tag at the front is how the call was sent, not part of what was said.
  return words
    .replace(/^(\s*@\w+)+\s*/, "")
    .replace(/[ \t]+/g, " ")
    .replace(/\s*\n\s*/g, "\n")
    .trim()
}

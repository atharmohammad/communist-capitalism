// The gate on a line for a tag that is not a call, and who counts as having typed the bot's handle:
// node --experimental-strip-types --import ./scripts/ts-resolve.mjs scripts/test-roast.ts
import { checkRoast, typedAtBot } from "../functions/lib/roast.ts"

let failed = 0
const check = (name: string, ok: boolean, got?: unknown) => {
  if (ok) return
  failed++
  console.log("FAIL", name, got === undefined ? "" : JSON.stringify(got))
}
const ok = (kind: "roast" | "answer", text: string, opts = {}) => checkRoast(kind, text, opts).length === 0

check("typed at the bot", typedAtBot("@trycommunist hello", "trycommunist"))
check("typed mid-sentence, any case", typedAtBot("what does @TryCommunist think", "trycommunist"))
check("carried along only", !typedAtBot("lol true", "trycommunist"))
check("a longer handle is someone else", !typedAtBot("@trycommunist_fan hi", "trycommunist"))

check("a plain roast passes", ok("roast", "Lovely story. Now name a token and a direction, or let the adults work."))
check("a roast with no ask for a trade", !ok("roast", "Lovely story. Truly moving."))
check("an answer needs no ask", ok("answer", "Free. Tag me with a token and long or short, and try to be right."))
check("a link", !ok("roast", "Nice. Bring a trade, see scam.xyz"))
check("a tag", !ok("roast", "Ask @someone, then bring a trade."))
check("a token named", !ok("roast", "Cute. Bring a trade, like $WIF."))
check("reads as bought", !ok("roast", "Fine, I'm in. Bring a trade."))
check("reads as liked", !ok("roast", "I like it, sizing it up. Bring a trade."))
check("a promise", !ok("answer", "Call well and it will moon, guaranteed."))
check("two lines", !ok("roast", "Nice.\nBring a trade."))
check("too long", !ok("roast", "Bring a trade. ".repeat(12)))
check("two numbers", !ok("answer", "From 100 to 100000, bring a trade."))
check("the same line again", !ok("roast", "Cute. Now bring a trade.", { recent: ["cute, now bring a trade"] }))
check("their post repeated", !ok("roast", "my cat knocked my ledger off the table, bring a trade", { theirs: "i asked my cat and my cat knocked my ledger off the table today" }))

console.log(failed ? `${failed} failed` : "ok")
if (failed) process.exit(1)

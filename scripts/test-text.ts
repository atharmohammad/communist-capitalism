// How a call's text is shown: node --experimental-strip-types scripts/test-text.ts
import { typedText } from "../src/lib/call-text.ts"

const ETCHY = "GM8EysYT8NRSsoULdeYShbRsUdhoUoiB9EN4eW3YETCH"
const MIHAO = "4CxjZyMNoF1p6eXHXHv1TWpS2X47CuUmLwtGe18spump"
const cases: [string, string, { mint: string; token: string }[], string][] = [
  [
    "a cashtag X rewrote, with the address added on its own line",
    `@trycommunist @trycommunist long solana:${ETCHY}, up 60% today and buyers still beat sellers 2 to 1\n\n ${ETCHY}`,
    [{ mint: ETCHY, token: "ETCHY" }],
    "long $ETCHY, up 60% today and buyers still beat sellers 2 to 1",
  ],
  [
    "a named token with the address stuck on the end",
    `@trycommunist long mihao, buyers beat sellers almost 3 to 1 this hour and volume is about 2x the day's average ${MIHAO}`,
    [{ mint: MIHAO, token: "mihao" }],
    "long mihao, buyers beat sellers almost 3 to 1 this hour and volume is about 2x the day's average",
  ],
  ["an address the person pasted, nothing else names the token", `@trycommunist long ${MIHAO} it is moving`, [{ mint: MIHAO, token: "mihao" }], "long mihao it is moving"],
  ["an address as the last word, nothing else names the token", `@trycommunist long ${MIHAO}`, [{ mint: MIHAO, token: "mihao" }], "long mihao"],
  ["an address the record does not know", `@trycommunist short ${ETCHY}`, [], "short GM8E…ETCH"],
  [
    "two legs",
    `@trycommunist long solana:${ETCHY} and long mihao ${ETCHY} ${MIHAO}`,
    [{ mint: ETCHY, token: "ETCHY" }, { mint: MIHAO, token: "mihao" }],
    "long $ETCHY and long mihao",
  ],
  ["plain text is left alone", "@trycommunist long $SOL, looks strong", [], "long $SOL, looks strong"],
]
let failed = 0
for (const [name, text, tokens, want] of cases) {
  const got = typedText(text, tokens)
  if (got !== want) {
    failed++
    console.log(`FAIL ${name}\n  want ${JSON.stringify(want)}\n  got  ${JSON.stringify(got)}`)
  }
}
console.log(failed ? `${failed} failed` : `ok, ${cases.length} cases`)
if (failed) process.exit(1)

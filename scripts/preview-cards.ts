// Draws sample cards to a folder: node --experimental-strip-types --import ./scripts/ts-resolve.mjs scripts/preview-cards.ts /tmp/cards
import { writeFileSync } from "node:fs"
import { draw, frontFor } from "../functions/card.ts"

const out = process.argv[2] || "/tmp/cards"
const call = (extra: any = {}) => ({ handle: "onlypoofdev", token: "JUP", direction: "long", status: "taken", ...extra })
const cases: Record<string, [any, any]> = {
  win: [call(), { status: "closed", pnlUsd: 0.26, gainPct: 8.6 }],
  loss: [call({ direction: "short", token: "WIF" }), { status: "closed", pnlUsd: -0.5, gainPct: -16.7 }],
  passed: [call({ status: "dropped" }), null],
  open: [call(), { status: "open" }],
  checking: [call({ status: "new" }), null],
  longwin: [call({ handle: "a_very_long_handl", token: "SUPERLONGTOKENNAME" }), { status: "closed", pnlUsd: 5, gainPct: 1234.56 }],
  longloss: [call({ handle: "abcdefghijklmno", token: "WIFHATWIFHAT", direction: "short" }), { status: "closed", pnlUsd: -1, gainPct: -100 }],
}
for (const [name, [c, t]] of Object.entries(cases)) writeFileSync(`${out}/${name}.png`, await draw(frontFor(c, t)).png())
console.log("written", Object.keys(cases).join(" "))

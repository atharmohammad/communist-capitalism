// Checks the gate replies pass before they are posted (functions/lib/voice.ts).
// Run: node --experimental-strip-types scripts/test-voice.ts
import { checkReply } from "../functions/lib/voice.ts"

let bad = 0
const check = (name: string, ok: boolean, detail?: unknown) => {
  if (!ok) bad++
  console.log(ok ? "ok  " : "FAIL", name, detail === undefined ? "" : JSON.stringify(detail))
}
const fine = (kind: any, text: string, opts: any = {}) => check(`passes: ${text}`, checkReply(kind, text, opts).length === 0, checkReply(kind, text, opts))
const refused = (kind: any, text: string, why: RegExp, opts: any = {}) => check(`refused (${why.source}): ${text.slice(0, 60)}`, checkReply(kind, text, opts).some((p) => why.test(p)), checkReply(kind, text, opts))

fine("yes", "Annoyingly, you're right. I'm in.")
fine("yes", "Fine. In, at 2x, because apparently I learn nothing.")
fine("no", "You are describing a chart from yesterday. Pass.")
fine("no", "That pool is 3 days old. It can't even walk yet. Pass.")
fine("win", "Closed +8.6%. 8.6 points on your score.", { gain: 8.58, share: 100 })
fine("win", "Closed green, +8.6%. Don't let it go to your head.", { gain: 8.58 })
fine("win", "Closed +8.6%. Your share so far is 12.4%, and it moves as others win.", { gain: 8.58, share: 12.4 })
fine("loss", "Stopped out. We lose together, comrade.")
refused("yes", "Volume is 3x the day average and 41 buyers came in. I'm in.", /numbers/)
refused("yes", "Interesting chart you have there.", /taken/)
refused("yes", "Nah. Pass.", /reads as a pass/)
refused("no", "Interesting chart you have there.", /passed/)
refused("no", "No. See the full reasons at communistcapitalism.openapps.xyz", /link/)
refused("no", "No, and @thesisguy should know better.", /tags someone/)
refused("no", "No.\nReally no.\nStill no.", /two lines/)
refused("no", "No. DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263 is a puddle.", /address/)
refused("yes", "I'm in. This one is guaranteed.", /promises/)
refused("win", "Closed +8.6%. You own 100% of the pot now.", /owns part of the pot/, { gain: 8.58, share: 100 })
refused("win", "Closed +8.6%. That is 12.4% of the pot.", /owns part of the pot/, { gain: 8.58, share: 12.4 })
refused("win", "Closed +8.6%. Your share so far is 12.5%.", /not the gain/, { gain: 8.58, share: 12.4 })
refused("win", "Closed green. Well called.", /gain and the points/, { gain: 8.58 })
refused("win", "Closed +8.7%. 8.7 points on your score.", /gain and the points/, { gain: 8.58 })
refused("win", "Closed +8.6%. 8.6 points on your score.", /no gain on record/, { gain: null })
refused("loss", "Stopped out, down 4%. We lose together.", /no sums/)
refused("no", "No. " + "This goes on and on. ".repeat(10), /characters/)
refused("no", "No. volume is picking up and the dev just burned supply is not a thesis.", /repeats/, { callerText: "@trycommunist long BONK volume is picking up and the dev just burned supply" })
fine("like", "Annoyingly, I like it. Sizing it up before I regret this.")
fine("like", "Ok, I see it. Sizing it up, don't get excited.")
refused("like", "I like it. I'm in.", /reads as bought/)
refused("like", "Like it. Bought a little while I size the rest.", /reads as bought/)
refused("like", "Interesting chart you have there.", /like the call/)
refused("like", "I like the confidence. Pass.", /reads as a pass/)
console.log(bad ? `${bad} failed` : "all passed")
process.exit(bad ? 1 : 0)

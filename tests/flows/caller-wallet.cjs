// Walks the caller's wallet on a preview with simulated money: banner, panel, withdraw, share.
// Usage: node tests/flows/caller-wallet.cjs <previewAppId> [phone]
// The preview must be seeded with a caller whose wallet is the tester "alice" and who has new paid wins.
const assert = require("node:assert/strict")
const { execFileSync } = require("node:child_process")
const { withPreviewBrowser } = require("/opt/data/skills-managed/openapps-internal/scripts/preview-browser.js")

const PREVIEW = process.argv[2]
const PHONE = process.argv[3] === "phone"
const SIGNIN = "/opt/data/skills-managed/openapps-internal/scripts/preview-signin.js"
const OTHER = "9xQeWvG816bUx9EPjHmaT23yvVM2ZWbrrpZb9PusVFin"
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const out = []
const say = (name, value) => { out.push(name + ": " + (typeof value === "string" ? value : JSON.stringify(value))); console.log(out.at(-1)) }

withPreviewBrowser({ previewAppId: PREVIEW }, async ({ persona }) => {
  const a = await persona("alice")
  if (PHONE) await a.cdp("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true })
  else await a.cdp("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false })
  const text = (sel) => a.evaluate(`(document.querySelector(${JSON.stringify(sel)})?.innerText ?? null)`)
  const until = async (expr, ms = 15000) => { for (let i = 0; i < ms / 250; i++) { if (await a.evaluate(expr)) return true; await sleep(250) } return false }
  const click = (label, scope = "document") => a.evaluate(`(() => { const el = [...${scope}.querySelectorAll('button,a')].find((e) => e.innerText.trim() === ${JSON.stringify(label)} || e.getAttribute('aria-label') === ${JSON.stringify(label)}); if (!el) return false; el.click(); return true })()`)
  const type = (id, value) => a.evaluate(`(() => { const el = document.getElementById(${JSON.stringify(id)}); const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(el, ${JSON.stringify(value)}); el.dispatchEvent(new Event('input', { bubbles: true })); return true })()`)
  const alertText = () => text('[role="dialog"] [role="alert"]')
  const overflow = () => a.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")

  await a.cdp("Runtime.enable", {})
  a.on("Runtime.consoleAPICalled", (e) => { if (e.type === "warning" || e.type === "error") console.log("page " + e.type + ": " + e.args.map((x) => x.value ?? x.description ?? "").join(" ").slice(0, 600)) })
  // Sign the tester in: inject the session, load another page so the app starts with it, and try once more if it did not take.
  const signIn = async (p) => {
    for (let i = 0; i < 3; i++) {
      await p.goto("/")
      await p.injectSession()
      await p.goto("/callers")
      for (let k = 0; k < 40; k++) { if (await p.evaluate(`!!document.querySelector('header button[aria-label^="Your wallet"]')`)) return; await sleep(250) }
    }
    throw new Error("the tester could not be signed in")
  }
  await signIn(a)
  await a.goto("/")
  assert.ok(await until(`!!document.querySelector('section[aria-label="You were paid"]')`, 30000), "banner did not show: " + (await a.evaluate("document.body.innerText.slice(0, 200)")))
  say("banner", (await text('section[aria-label="You were paid"]')).replace(/\n+/g, " | "))
  say("header", (await text("header")).replace(/\n+/g, " | "))
  say("sideways overflow px", await overflow())
  say("banner share link", await a.evaluate(`decodeURIComponent([...document.querySelectorAll('section[aria-label="You were paid"] a')].find((e) => e.innerText.trim() === 'Share on X').href)`))

  // The header button opens the panel.
  assert.ok(await a.evaluate(`(() => { const b = document.querySelector('header button[aria-label^="Your wallet"]'); if (!b) return false; b.click(); return true })()`), "no header wallet button")
  assert.ok(await until(`!!document.querySelector('[data-slot="sheet-content"]')`), "panel did not open")
  await sleep(400)
  say("panel", (await text('[data-slot="sheet-content"]')).replace(/\n+/g, " | "))
  say("panel width px", await a.evaluate(`Math.round(document.querySelector('[data-slot="sheet-content"]').getBoundingClientRect().width)`))
  const before = await a.evaluate(`document.querySelector('header button[aria-label^="Your wallet"]').innerText.trim()`)

  // Withdraw: every refusal, then a real send.
  assert.ok(await click("Withdraw", `document.querySelector('[data-slot="sheet-content"]')`))
  assert.ok(await until(`/all of it/.test(document.querySelector('[role="dialog"]')?.innerText ?? '')`), "withdraw sheet did not open")
  say("sheet", (await text('[role="dialog"]')).replace(/\n+/g, " | "))
  const submit = () => a.evaluate(`(() => { const b = document.querySelector('[role="dialog"] button[type="submit"]'); b.click(); return b.innerText.trim() })()`)
  const tryIt = async (to) => { await type("withdraw-to", to); const label = await submit(); await sleep(300); return { label, alert: await alertText() } }
  say("amount field present", await a.evaluate(`!!document.getElementById('withdraw-amount') || [...document.querySelectorAll('[role="dialog"] button')].some((b) => b.innerText.trim() === 'Max')`))
  say("refuse bad address", await tryIt("not-an-address"))
  say("refuse own address", await tryIt(a.address))

  // A rejected approval sends nothing.
  await type("withdraw-to", OTHER)
  a.reject()
  say("button names amount", await submit())
  assert.ok(await until(`!!document.querySelector('[role="dialog"] [role="alert"]')`, 30000), "no message after a rejected approval")
  say("after reject", await alertText())
  say("balance after reject", await a.evaluate(`document.querySelector('header button[aria-label^="Your wallet"]').innerText.trim()`))

  // The balance changes while the sheet is open: the press sends nothing, shows the new amount and asks again.
  execFileSync("openapps", ["wallet", "fund", a.address, "--app-id", PREVIEW, "--mint", "USDC", "--amount", "3"], { stdio: "ignore" })
  await sleep(1500)
  await submit()
  assert.ok(await until(`/changed/.test(document.querySelector('[role="dialog"] [role="alert"]')?.innerText ?? '')`, 20000), "no notice of a changed balance: " + (await text('[role="dialog"]')))
  say("after balance changed", await alertText())
  say("button after change", await a.evaluate(`document.querySelector('[role="dialog"] button[type="submit"]').innerText.trim()`))
  const full = await a.evaluate(`document.querySelector('[role="dialog"] button[type="submit"]').innerText.trim().replace('Withdraw ', '')`)

  // The harness wallet cannot approve on this preview's data address, so the send itself is made by the same tester
  // from the command line, under the same rules: everything the wallet holds, to an address that never held USDC.
  const micro = Math.round(Number(full.replace(/[^0-9.]/g, "")) * 1e6)
  const sent = execFileSync("node", [SIGNIN, "--preview", PREVIEW, "--as", "alice", "--cli", "data", "set", "--path", "out/usdc/withdrawals/flow" + Date.now(), "--data", JSON.stringify({ to: OTHER, usdc: micro }), "--json"], { encoding: "utf8" })
  say("full-balance send", sent.replace(/\s+/g, " ").slice(0, 200))
  await a.evaluate(`(() => { [...document.querySelectorAll('[role="dialog"] button')].find((b) => b.innerText.trim() === 'Close')?.click(); return true })()`)
  await a.goto("/callers")
  assert.ok(await until(`document.querySelector('header button[aria-label^="Your wallet"]')?.innerText.trim().startsWith('$')`, 20000), "no balance after reload")
  const after = await a.evaluate(`document.querySelector('header button[aria-label^="Your wallet"]').innerText.trim().split('\\n')[0]`)
  say("balance before -> after", before + " -> " + after)
  assert.equal(after, "$0.00", "the wallet is not empty after withdrawing all of it")

  // Nothing left: the sheet says so and the button is off.
  await sleep(500)
  await a.evaluate(`(() => { document.querySelector('header button[aria-label^="Your wallet"]').click(); return true })()`)
  await until(`!!document.querySelector('[data-slot="sheet-content"]')`)
  await sleep(400)
  await click("Withdraw", `document.querySelector('[data-slot="sheet-content"]')`)
  await until(`/Nothing to withdraw/.test(document.querySelector('[role="dialog"]')?.innerText ?? '')`, 10000)
  say("empty wallet sheet", (await text('[role="dialog"]')).replace(/\n+/g, " | "))
  say("empty wallet button off", await a.evaluate(`document.querySelector('[role="dialog"] button[type="submit"]').disabled`))
  await a.evaluate(`(() => { [...document.querySelectorAll('[role="dialog"] button')].find((b) => b.innerText.trim() === 'Close')?.click(); return true })()`)

  // Closing the banner makes it stay gone after a reload.
  await a.goto("/")
  assert.ok(await until(`!!document.querySelector('section[aria-label="You were paid"]')`, 30000), "banner gone before it was closed")
  assert.ok(await click("Close", `document.querySelector('section[aria-label="You were paid"]')`), "no close on banner")
  await sleep(1500)
  await a.goto("/")
  await sleep(5000)
  say("banner after close and reload", await a.evaluate(`!!document.querySelector('section[aria-label="You were paid"]')`))

  // Someone else, signed in, sees no banner and none of her wins.
  const b = await persona("bob")
  await signIn(b)
  await b.goto("/")
  await sleep(6000)
  say("other person sees banner", await b.evaluate(`!!document.querySelector('section[aria-label="You were paid"]')`))
  say("other person header", (await b.evaluate(`document.querySelector('header').innerText`)).replace(/\n+/g, " | "))
}).catch((e) => { console.error("FAILED: " + e.message); process.exitCode = 1 })

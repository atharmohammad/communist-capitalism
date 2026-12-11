// Walks the caller's wallet on a preview with simulated money: banner, panel, withdraw, share.
// Usage: node tests/flows/caller-wallet.cjs <previewAppId> [phone]
// The preview must be seeded with a caller whose wallet is the tester "alice" and who has new paid wins.
const assert = require("node:assert/strict")
const { withPreviewBrowser } = require("/opt/data/skills-managed/openapps-internal/scripts/preview-browser.js")

const PREVIEW = process.argv[2]
const PHONE = process.argv[3] === "phone"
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

  await a.goto("/")
  await a.injectSession()
  await a.goto("/")
  assert.ok(await until(`!!document.querySelector('section[aria-label="You were paid"]')`), "banner did not show")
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
  assert.ok(await until(`!!document.getElementById('withdraw-amount')`), "withdraw sheet did not open")
  say("sheet", (await text('[role="dialog"]')).replace(/\n+/g, " | "))
  const submit = () => a.evaluate(`(() => { const b = document.querySelector('[role="dialog"] button[type="submit"]'); b.click(); return b.innerText.trim() })()`)
  const tryIt = async (amount, to) => { await type("withdraw-amount", amount); await type("withdraw-to", to); const label = await submit(); await sleep(300); return { label, alert: await alertText() } }
  say("refuse zero", await tryIt("0", OTHER))
  say("refuse words", await tryIt("abc", OTHER))
  say("refuse too much", await tryIt("99999999", OTHER))
  say("refuse bad address", await tryIt("1", "not-an-address"))
  say("refuse own address", await tryIt("1", a.address))
  await click("Max", `document.querySelector('[role="dialog"]')`)
  say("max fills", await a.evaluate(`document.getElementById('withdraw-amount').value`))

  // A rejected approval sends nothing.
  await type("withdraw-amount", "12.40"); await type("withdraw-to", OTHER)
  a.reject()
  say("button names amount", await submit())
  assert.ok(await until(`!!document.querySelector('[role="dialog"] [role="alert"]')`, 30000), "no message after a rejected approval")
  say("after reject", await alertText())
  say("balance after reject", await a.evaluate(`document.querySelector('header button[aria-label^="Your wallet"]').innerText.trim()`))

  // Approve once, press three times: one send.
  a.approve()
  await a.evaluate(`(() => { const b = document.querySelector('[role="dialog"] button[type="submit"]'); b.click(); b.click(); b.click(); return true })()`)
  assert.ok(await until(`/^Sent /.test(document.querySelector('[role="dialog"] h2')?.innerText ?? '')`, 45000), "Sent did not show: " + (await text('[role="dialog"]')))
  say("sent", (await text('[role="dialog"]')).replace(/\n+/g, " | "))
  say("sent share link", await a.evaluate(`decodeURIComponent([...document.querySelectorAll('[role="dialog"] a')].find((e) => e.innerText.trim() === 'Share your win on X')?.href ?? '')`))
  await sleep(1500)
  const after = await a.evaluate(`document.querySelector('header button[aria-label^="Your wallet"]').innerText.trim()`)
  say("balance before -> after", before + " -> " + after)
  const num = (s) => Number(s.replace(/[^0-9.]/g, ""))
  assert.equal(Math.round((num(before) - num(after)) * 100), 1240, "the balance did not fall by exactly one send")
  await click("Done", `document.querySelector('[role="dialog"]')`)

  // Closing the banner makes it stay gone after a reload.
  await sleep(500)
  assert.ok(await click("Close", `document.querySelector('section[aria-label="You were paid"]')`), "no close on banner")
  await sleep(1500)
  await a.goto("/")
  await sleep(5000)
  say("banner after close and reload", await a.evaluate(`!!document.querySelector('section[aria-label="You were paid"]')`))

  // Someone else, signed in, sees no banner and none of her wins.
  const b = await persona("bob")
  await b.goto("/")
  await b.injectSession()
  await b.goto("/")
  await sleep(6000)
  say("other person sees banner", await b.evaluate(`!!document.querySelector('section[aria-label="You were paid"]')`))
  say("other person header", (await b.evaluate(`document.querySelector('header').innerText`)).replace(/\n+/g, " | "))
}).catch((e) => { console.error("FAILED: " + e.message); process.exitCode = 1 })

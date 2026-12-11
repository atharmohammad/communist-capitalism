// Reads the Callers page on a preview as a visitor and as the tester "alice", on desktop and phone.
// Usage: node tests/flows/callers.cjs <previewAppId>
const { withPreviewBrowser } = require("/opt/data/skills-managed/openapps-internal/scripts/preview-browser.js")
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const flat = (s) => String(s ?? "").replace(/\n+/g, " | ")

withPreviewBrowser({ previewAppId: process.argv[2] }, async ({ persona }) => {
  const read = async (p, label) => {
    for (const [name, width, height, mobile] of [["desktop", 1280, 900, false], ["phone", 390, 844, true]]) {
      await p.cdp("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile })
      await p.goto("/callers")
      for (let i = 0; i < 60; i++) { if (await p.evaluate(`!!document.querySelector('section[aria-label="Paid to callers"]') && !document.querySelector('main [data-slot="skeleton"]')`)) break; await sleep(250) }
      await sleep(800)
      console.log(`\n== ${label}, ${name}`)
      console.log("block: " + flat(await p.evaluate(`document.querySelector('section[aria-label="Paid to callers"]')?.innerText`)))
      console.log("list: " + flat(await p.evaluate(`[...document.querySelectorAll('main h2')].map((h) => h.closest('section')?.innerText).join(' || ')`)))
      console.log("sideways overflow px: " + (await p.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")))
      console.log("links: " + (await p.evaluate(`[...new Set([...document.querySelectorAll('main a')].map((a) => a.getAttribute('href')))].join(' ')`)))
      if (name === "desktop") console.log("halves side by side: " + (await p.evaluate(`(() => { const h = [...document.querySelectorAll('section[aria-label="Paid to callers"] h3')]; return h.length === 2 ? Math.abs(h[0].getBoundingClientRect().top - h[1].getBoundingClientRect().top) < 4 : 'one half' })()`)))
    }
  }
  const visitor = await persona("visitor")
  await read(visitor, "signed out")
  const a = await persona("alice")
  for (let i = 0; i < 3; i++) {
    await a.goto("/"); await a.injectSession(); await a.goto("/bot")
    let ok = false
    for (let k = 0; k < 40 && !ok; k++) { ok = await a.evaluate(`!!document.querySelector('header button[aria-label^="Your wallet"]')`); if (!ok) await sleep(250) }
    if (ok) break
  }
  await read(a, "signed in as the caller alice_calls")
  // The switch between this week and all time.
  const pressed = await a.evaluate(`(() => { const b = [...document.querySelectorAll('button[aria-pressed]')]; const off = b.find((x) => x.getAttribute('aria-pressed') === 'false'); if (!off) return 'no switch'; off.click(); return off.innerText })()`)
  await sleep(600)
  console.log("\nswitched to: " + pressed)
  console.log("list: " + flat(await a.evaluate(`[...document.querySelectorAll('main h2')].map((h) => h.closest('section')?.innerText).join(' || ')`)))
}).catch((e) => { console.error("FAILED: " + e.message); process.exitCode = 1 })

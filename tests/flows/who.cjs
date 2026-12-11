// Prints a preview tester's wallet address and account id. Usage: node tests/flows/who.cjs <previewAppId> [name]
const { withPreviewBrowser } = require("/opt/data/skills-managed/openapps-internal/scripts/preview-browser.js")
withPreviewBrowser({ previewAppId: process.argv[2] }, async ({ persona }) => {
  const p = await persona(process.argv[3] || "alice")
  await p.goto("/")
  await p.injectSession()
  await p.goto("/callers")
  await new Promise((r) => setTimeout(r, 4000))
  const header = await p.evaluate("document.querySelector('header').innerText")
  console.log(JSON.stringify({ address: p.address, header }))
}).catch((e) => { console.error(e.message); process.exitCode = 1 })

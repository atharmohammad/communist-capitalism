#!/usr/bin/env node
// Calls one OpenApps tool as the person signed in to the openapps CLI on this computer.
//   node oa.mjs <tool> '<json arguments>'
// It starts `npx openapps mcp`, makes the one call, prints the answer as JSON and exits.
// It talks only to that local command. Sign in first with `npx openapps login`.
import { spawn } from "node:child_process"

const [tool, raw = "{}"] = process.argv.slice(2)
if (!tool) {
  console.error("usage: node oa.mjs <tool> '<json arguments>'")
  process.exit(2)
}
let args
try {
  args = JSON.parse(raw)
} catch {
  console.error("The arguments are not valid JSON.")
  process.exit(2)
}

const child = spawn(process.env.OPENAPPS_BIN || "npx", process.env.OPENAPPS_BIN ? ["mcp"] : ["--yes", "openapps", "mcp"], {
  stdio: ["pipe", "pipe", "inherit"],
})
const send = (message) => child.stdin.write(JSON.stringify({ jsonrpc: "2.0", ...message }) + "\n")
const done = (code, out) => {
  if (out !== undefined) console.log(typeof out === "string" ? out : JSON.stringify(out, null, 2))
  child.kill()
  process.exit(code)
}
const timer = setTimeout(() => done(1, { ok: false, error: "no answer from `openapps mcp` after 3 minutes" }), 180_000)

let buffer = ""
child.stdout.on("data", (chunk) => {
  buffer += chunk
  let end
  while ((end = buffer.indexOf("\n")) >= 0) {
    const line = buffer.slice(0, end).trim()
    buffer = buffer.slice(end + 1)
    if (!line) continue
    let message
    try {
      message = JSON.parse(line)
    } catch {
      continue
    }
    if (message.id === 1) {
      send({ method: "notifications/initialized" })
      send({ id: 2, method: "tools/call", params: { name: tool, arguments: args } })
    } else if (message.id === 2) {
      clearTimeout(timer)
      if (message.error) done(1, { ok: false, error: message.error })
      const text = (message.result?.content ?? []).map((part) => part.text ?? "").join("")
      let parsed = text
      try {
        parsed = JSON.parse(text)
      } catch {}
      done(message.result?.isError || parsed?.ok === false ? 1 : 0, parsed)
    }
  }
})
child.on("exit", (code) => {
  clearTimeout(timer)
  process.exit(code ?? 1)
})
send({ id: 1, method: "initialize", params: { protocolVersion: "2024-11-05", capabilities: {}, clientInfo: { name: "communistcapitalism-create-bot", version: "1" } } })

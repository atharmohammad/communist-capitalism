// The public lookup a bot uses to learn which wallet a caller connected.
// GET /wallet/<handle> answers the wallet that handle connected on Communist Capitalism, or 404.
// It reads only `handles/<handle>`, which anyone can already read on the site, and writes nothing.

const json = (status: number, body: unknown, cache = "no-store") =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": cache } })

export default async function wallet(req: Request, ctx: any) {
  if (req.method !== "GET" && req.method !== "HEAD") return json(405, { error: "method_not_allowed" })
  const parts = new URL(req.url).pathname.split("/").filter(Boolean)
  const rest = parts[0] === "wallet" ? parts.slice(1) : parts
  const handle = String(rest[0] ?? "").replace(/^@/, "").toLowerCase()
  if (rest.length !== 1 || !/^[a-z0-9_]{1,15}$/.test(handle)) return json(400, { error: "bad_handle" })
  let link: any
  try {
    link = await ctx.bounded.get(`handles/${handle}`)
  } catch {
    link = null
  }
  if (!link?.wallet) return json(404, { handle, connected: false })
  return json(200, { handle, connected: true, wallet: link.wallet, userId: link.userId ?? null, linkedAt: link.linkedAt ?? null })
}

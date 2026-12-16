import type { Receipts } from "@/lib/numbers"

/** Where an endpoint lives. CoinGecko's coin endpoints sit beside its on-chain ones, not under them. */
const api = (from: "CoinGecko" | "Phoenix", endpoint: string) =>
  from === "Phoenix" ? "Phoenix perp-api.phoenix.trade" : endpoint.startsWith("/coins/") ? "CoinGecko /api/v3" : "CoinGecko /api/v3/onchain"

/** The figures stored with a call, each under the endpoint it was read from and the time of that read. */
export function Numbers({ data, notes }: { data: Receipts; notes: string[] }) {
  return (
    <div className="receipts">
      <p className="words" style={{ marginTop: 4, fontSize: 15 }}>
        <b>Data source: {data.source}.</b>{" "}
        {data.pool
          ? `Read from the ${data.pool} pool${data.busiest ? ", the token's busiest by 24 hour volume," : ""} and saved with the call.`
          : data.source === "Phoenix"
            ? "A perp with no Solana pool, so its numbers come from the perp exchange itself. Saved with the call."
            : "A perp with no Solana pool. The asset's price and volume are CoinGecko's. The perp's price, candles, funding and open interest are from Phoenix, the exchange it trades on. Saved with the call."}
        {data.standIn ? ` CoinGecko has no price for ${data.standIn.for} itself, so ${data.standIn.coin}, a token backed by ${data.standIn.for}, stands in for it.` : null}
      </p>
      {data.groups.map((g) => (
        <div key={g.from + g.endpoint}>
          <div className="src">
            {api(g.from, g.endpoint)}
            {g.endpoint}
            {data.readAt ? <>. Read {data.readAt}.</> : null}
          </div>
          <dl>
            {g.rows.map(([label, value]) => (
              <div key={label} className={value.length > 60 ? "wide" : undefined}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      ))}
      {notes.map((note) => (
        <p key={note} className="note">{note}</p>
      ))}
    </div>
  )
}

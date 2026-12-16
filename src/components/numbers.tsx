import type { Receipts } from "@/lib/numbers"

const API = { CoinGecko: "CoinGecko /api/v3/onchain", Phoenix: "Phoenix perp-api.phoenix.trade" }

/** The figures stored with a call, each under the endpoint it was read from and the time of that read. */
export function Numbers({ data, notes }: { data: Receipts; notes: string[] }) {
  return (
    <div className="receipts">
      <p className="words" style={{ marginTop: 4, fontSize: 15 }}>
        <b>Data source: {data.source}.</b>{" "}
        {data.pool
          ? `Read from the ${data.pool} pool${data.busiest ? ", the token's busiest by 24 hour volume," : ""} and saved with the call.`
          : "A perp with no Solana pool, so its numbers come from the perp exchange itself. Saved with the call."}
      </p>
      {data.groups.map((g) => (
        <div key={g.from + g.endpoint}>
          <div className="src">
            {API[g.from]}
            {g.endpoint}
            {data.readAt ? <><br />Read {data.readAt}</> : null}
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

import { useState } from "react"

import { Blank, CallReceipt, LoadError, ReceiptSkeletons, StatBoard, TradeReceipt } from "@/components/receipts"
import { PageTitle, Section, SiteShell } from "@/components/site-shell"
import { useLive } from "@/hooks/use-live"
import { HARD_RULES, OFFICIAL, ago, notOpenYet, type Bot, type Call, type Day, type Stats } from "@/lib/data"
import { useTradesByCall } from "@/pages/home"

type Tab = "open" | "closed" | "calls"

export function BotPage() {
  const bot = useLive<Bot>(`bots/${OFFICIAL}`)
  const stats = useLive<Stats>(`stats/${OFFICIAL}`)
  const calls = useLive<Call[]>("calls", { sort: { createdAt: -1 }, limit: 100 })
  const days = useLive<Day[]>("days", { filter: { botId: OFFICIAL }, sort: { day: -1 }, limit: 7 })
  const trades = useTradesByCall()
  const [tab, setTab] = useState<Tab>("open")
  const open = (trades.data ?? []).filter((t) => t.status === "open" || t.status === "closing")
  const closed = (trades.data ?? []).filter((t) => t.status === "closed")
  const s = stats.data
  const handle = bot.data?.xHandle
  const what = "The bot that trades the one shared fund, trying to turn $100 into $100,000 without blowing up."
  const lead = notOpenYet(bot.data)
    ? `${what} ${handle ? `@${handle} on X is reading a short list of accounts only right now.` : ""}`
    : handle
      ? `${what} It reads its tags as @${handle} on X, trades only what a call asked for, and keeps this record in public.`
      : `${what} Its X account is not connected yet, so it is not taking calls. Its fund, rules and record will show here.`
  const tabs: [Tab, string, number | null][] = [
    ["open", "Open trades", trades.data ? open.length : null],
    ["closed", "Closed", trades.data ? closed.length : null],
    ["calls", "Every call", s?.calls ?? null],
  ]

  return (
    <SiteShell>
      <PageTitle kick="The committee of one." title="The fund manager" lead={lead} />
      {stats.error ? <LoadError /> : <StatBoard stats={s} loading={stats.loading} days={days.error ? undefined : (days.data ?? null)} />}
      {s ? (
        <p className="rule tw" style={{ fontSize: 14 }}>
          {s.wins ?? 0} won, {s.losses ?? 0} lost, {s.taken ?? 0} taken, {s.dropped ?? 0} denied
          {s.creditDays != null ? `, about ${Math.floor(s.creditDays)} days of credits left` : ""}
          {s.updatedAt ? `. Updated ${ago(s.updatedAt)}.` : "."}
        </p>
      ) : null}

      <Section kick="Every verdict, trade and result." title="Record">
        <div className="chips" role="tablist" aria-label="The record">
          {tabs.map(([key, name, count]) => (
            <button key={key} className="chip" type="button" role="tab" aria-selected={tab === key} onClick={() => setTab(key)}>
              {name} {count == null ? null : <i>{count}</i>}
            </button>
          ))}
        </div>
        <div style={{ marginTop: 24 }} role="tabpanel">
          {tab === "open" ? (
            trades.loading ? <ReceiptSkeletons /> : trades.error ? <LoadError /> : open.length ? open.map((t) => <TradeReceipt key={t.id} trade={t} />) : <Blank title="No open trades">The bot is in cash. Holding cash is a decision too.</Blank>
          ) : tab === "closed" ? (
            trades.loading ? <ReceiptSkeletons /> : closed.length ? closed.map((t) => <TradeReceipt key={t.id} trade={t} />) : <Blank title="No closed trades yet">Every result is posted here with its numbers, wins and losses alike.</Blank>
          ) : calls.loading ? (
            <ReceiptSkeletons />
          ) : calls.error ? (
            <LoadError />
          ) : calls.data?.length ? (
            calls.data.map((c) => <CallReceipt key={c.id} call={c} trade={trades.byCall.get(c.id)} />)
          ) : (
            <Blank title="No calls yet">Calls the bot takes and calls it denies both show here, with the reason.</Blank>
          )}
        </div>
      </Section>

      <Section kick="No call can move them." title="Hard rules">
        <dl className="rows">
          {HARD_RULES.map((row) => (
            <div key={row.rule}>
              <dt>{row.rule}</dt>
              <dd>{row.number}</dd>
            </div>
          ))}
        </dl>
        <p className="rule">
          The token rules are checked in code before any trade. Everything else is the bot's judgement: whether a post is a real call, which calls to take, at
          what size and leverage, and when to close. A new caller gets a small size. A record earns more. The bot only opens a trade a call asked for. The
          share rules are held on chain: no caller can be paid before the goal, and at the goal the whole pot moves into a locked payout account, and each caller withdraws their own share from it, never more than the fund. The bot cannot pay anyone. Then the bot stops.
        </p>
      </Section>
    </SiteShell>
  )
}

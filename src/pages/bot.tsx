import { CallGuide } from "@/components/call-guide"
import { Blank, CallReceipt, CallsADay, LoadError, ReceiptSkeletons, StatBoard, TradeReceipt } from "@/components/receipts"
import { PageTitle, Section, SiteShell } from "@/components/site-shell"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useLive } from "@/hooks/use-live"
import { HARD_RULES, OFFICIAL, ago, notOpenYet, type Bot, type Call, type Day, type Stats } from "@/lib/data"
import { PLATFORM } from "@/lib/mode"
import { useTradesByCall } from "@/pages/home"

export function BotPage() {
  const bot = useLive<Bot>(`bots/${OFFICIAL}`)
  const stats = useLive<Stats>(`stats/${OFFICIAL}`)
  const calls = useLive<Call[]>("calls", { sort: { createdAt: -1 }, limit: 100 })
  const days = useLive<Day[]>("days", { filter: { botId: OFFICIAL }, sort: { day: -1 }, limit: 7 })
  const trades = useTradesByCall()
  const open = (trades.data ?? []).filter((t) => t.status === "open" || t.status === "closing")
  const closed = (trades.data ?? []).filter((t) => t.status === "closed")
  const s = stats.data
  const handle = bot.data?.xHandle
  const share = bot.data?.callerShareBps
  const rules = HARD_RULES.map((row) => (row.rule === "Caller's share" && share ? { ...row, number: share / 100 + "%" } : row))
  const title = PLATFORM ? "The fund manager" : bot.data?.name || "This bot"
  const lead = notOpenYet(bot.data)
    ? `${PLATFORM ? "The bot that trades the Shill Me fund" : "This bot"} is coming soon. It is not taking calls yet. ${handle ? `@${handle} is the account to tag on X once it opens.` : ""}`
    : PLATFORM
    ? handle
      ? `The bot that trades the Shill Me fund. It reads its tags as @${handle} on X, trades from its own fund, and keeps this record in public.`
      : "The bot that trades the Shill Me fund. Its X account is not connected yet, so it is not taking calls. Its fund, rules and record will show here."
    : handle
      ? `It trades on calls people tag it with as @${handle} on X, from its own fund, and pays the caller ${share ? share / 100 + "%" : "a share"} of the profit. This is its public record.`
      : "This bot is being set up. Its X account is not connected yet, so it is not taking calls. Its fund, rules and record will show here."

  return (
    <SiteShell>
      <PageTitle title={title} lead={lead} />
      {stats.error ? <LoadError /> : <StatBoard stats={s} loading={stats.loading} />}
      {days.error ? null : <CallsADay days={days.data} loading={days.loading} />}
      {s ? (
        <p className="mt-3 font-mono text-xs text-muted-foreground">
          {s.wins ?? 0} won · {s.losses ?? 0} lost · {s.taken ?? 0} taken · {s.dropped ?? 0} dropped
          {s.creditDays != null ? ` · about ${Math.floor(s.creditDays)} days of credits left` : ""}
          {s.updatedAt ? ` · updated ${ago(s.updatedAt)}` : ""}
        </p>
      ) : null}

      {PLATFORM ? null : (
        <Section title="Make a call">
          <CallGuide />
        </Section>
      )}

      <Section title="Record">
        <Tabs defaultValue="open">
          <TabsList>
            <TabsTrigger value="open">Open trades{open.length ? ` (${open.length})` : ""}</TabsTrigger>
            <TabsTrigger value="closed">Closed</TabsTrigger>
            <TabsTrigger value="calls">Every call</TabsTrigger>
          </TabsList>
          <TabsContent value="open" className="mt-4">
            {trades.loading ? (
              <ReceiptSkeletons rows={2} />
            ) : trades.error ? (
              <LoadError />
            ) : open.length ? (
              <div className="grid gap-3">{open.map((t) => <TradeReceipt key={t.id} trade={t} />)}</div>
            ) : (
              <Blank title="No open trades">The bot is in cash. Holding cash is a decision too.</Blank>
            )}
          </TabsContent>
          <TabsContent value="closed" className="mt-4">
            {trades.loading ? (
              <ReceiptSkeletons rows={2} />
            ) : closed.length ? (
              <div className="grid gap-3">{closed.map((t) => <TradeReceipt key={t.id} trade={t} />)}</div>
            ) : (
              <Blank title="No closed trades yet">Every result is posted here with its numbers, wins and losses alike.</Blank>
            )}
          </TabsContent>
          <TabsContent value="calls" className="mt-4">
            {calls.loading ? (
              <ReceiptSkeletons />
            ) : calls.error ? (
              <LoadError />
            ) : calls.data?.length ? (
              <div className="grid gap-3">{calls.data.map((c) => <CallReceipt key={c.id} call={c} trade={trades.byCall.get(c.id)} />)}</div>
            ) : (
              <Blank title="No calls yet">Calls the bot takes and calls it drops both show here, with the reason.</Blank>
            )}
          </TabsContent>
        </Tabs>
      </Section>

      <Section title="Hard rules" aside="No call can move them">
        <dl className="rounded-md border bg-card">
          {rules.map((row, i) => (
            <div key={row.rule} className={`flex items-baseline justify-between gap-4 px-4 py-2.5 sm:px-5 ${i ? "perforated" : ""}`}>
              <dt className="text-sm">{row.rule}</dt>
              <dd className="text-right font-mono text-sm tabular-nums">{row.number}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 max-w-prose text-sm leading-relaxed text-muted-foreground">
          The token rules are checked in code before any trade. Everything else is the bot's judgement: whether a post is a real call, which calls to take, at
          what size, and when to close. A new caller gets a small size. A record earns more. The bot only opens a trade a call asked for.
        </p>
      </Section>
    </SiteShell>
  )
}

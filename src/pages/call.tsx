import { useState } from "react"
import { CheckIcon } from "lucide-react"
import { toast } from "sonner"

import { PageTitle, Section, SiteShell } from "@/components/site-shell"
import { Button } from "@/components/ui/button"
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { Textarea } from "@/components/ui/textarea"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { useLive } from "@/hooks/use-live"
import { useXLink } from "@/hooks/use-x-link"
import { signIn } from "@/lib/bounded"
import { OFFICIAL, type Bot } from "@/lib/data"

const parts: [string, string][] = [
  ["Token", "The ticker and the Solana mint address"],
  ["Direction", "Long or short"],
  ["Thesis", "What will happen, and why now"],
  ["Wrong if", "The price or event that proves the call wrong"],
  ["Time frame", "How long the idea needs"],
  ["Evidence", "Facts that can be checked, in a reply under the post"],
]

const MINT = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/

function Step({ n, title, done, children }: { n: number; title: string; done?: boolean; children: React.ReactNode }) {
  return (
    <div className="perforated grid gap-3 py-5 sm:grid-cols-[2.5rem_1fr]">
      <div className="flex size-7 items-center justify-center rounded-full border font-mono text-xs">{done ? <CheckIcon className="size-4 text-success" aria-label="Done" /> : n}</div>
      <div className="min-w-0">
        <h3 className="text-xl">{title}</h3>
        <div className="mt-2 text-sm leading-relaxed text-muted-foreground">{children}</div>
      </div>
    </div>
  )
}

export function CallPage() {
  const { user, x, loading, error, connect } = useXLink()
  const bot = useLive<Bot>(`bots/${OFFICIAL}`)
  const botHandle = bot.data?.xHandle ?? null
  const [ticker, setTicker] = useState("")
  const [mint, setMint] = useState("")
  const [direction, setDirection] = useState("long")
  const [thesis, setThesis] = useState("")
  const [wrongIf, setWrongIf] = useState("")
  const [time, setTime] = useState("")

  const cleanTicker = ticker.trim().replace(/^\$/, "").toUpperCase()
  const mintOk = MINT.test(mint.trim())
  const lines = [
    `@${botHandle ?? "bot"} $${cleanTicker || "TICKER"} ${direction}`,
    mint.trim() || "mint address",
    thesis.trim() ? `Thesis: ${thesis.trim()}` : "",
    wrongIf.trim() ? `Wrong if: ${wrongIf.trim()}` : "",
    time.trim() ? `Time: ${time.trim()}` : "",
  ].filter(Boolean)
  const text = lines.join("\n")
  const ready = !!botHandle && !!cleanTicker && mintOk && thesis.trim().length > 0 && text.length <= 280

  const start = () =>
    signIn().catch((e: unknown) => {
      if (!(e instanceof Error && e.message === "cancelled")) toast.error("Sign-in did not finish. Try again.")
    })

  return (
    <SiteShell width="narrow">
      <PageTitle title="Make a call" lead="Call a token in public. If the bot trades it and the trade closes in profit, half of the profit lands in your wallet." />

      <Step n={1} title="Sign in" done={!!user}>
        {loading && !user ? (
          <Skeleton className="h-9 w-28" />
        ) : user ? (
          <p>
            You are signed in. Your payout wallet is <span className="font-mono text-xs break-all text-foreground">{user.address ?? "not ready yet"}</span>
          </p>
        ) : (
          <>
            <p>Signing in gives you a wallet. Payouts go there.</p>
            <Button className="mt-3 h-11 w-full sm:h-9 sm:w-auto" onClick={start}>
              Sign in
            </Button>
          </>
        )}
      </Step>

      <Step n={2} title="Connect X" done={!!x}>
        {x ? (
          <p>
            Connected as <span className="font-medium text-foreground">@{x.handle}</span>. Calls from this handle are paid to your wallet.
          </p>
        ) : (
          <>
            <p>The bot pays the handle that made the call, so it needs to know which wallet is yours. A call from a handle that is not connected is not traded.</p>
            <Button className="mt-3 h-11 w-full sm:h-9 sm:w-auto" variant={user ? "default" : "outline"} disabled={!user || loading} onClick={() => void connect()}>
              Connect X
            </Button>
          </>
        )}
        {error ? <p className="mt-2 text-destructive">{error}</p> : null}
      </Step>

      <Step n={3} title="Tag the bot with your call">
        <p>
          {botHandle
            ? `Post on X and tag @${botHandle}. The bot reads its tags every minute and replies with its verdict.`
            : "The bot's X account is not connected yet, so it is not reading calls. You can sign in and connect X now and be ready."}
        </p>
        <FieldGroup className="mt-4 text-foreground">
          <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
            <Field>
              <FieldLabel htmlFor="ticker">Ticker</FieldLabel>
              <Input id="ticker" value={ticker} onChange={(e) => setTicker(e.target.value)} placeholder="BONK" maxLength={12} autoCapitalize="characters" />
            </Field>
            <Field>
              <FieldLabel>Direction</FieldLabel>
              <ToggleGroup type="single" variant="outline" value={direction} onValueChange={(v) => v && setDirection(v)}>
                <ToggleGroupItem value="long" className="px-4">Long</ToggleGroupItem>
                <ToggleGroupItem value="short" className="px-4">Short</ToggleGroupItem>
              </ToggleGroup>
            </Field>
          </div>
          <Field>
            <FieldLabel htmlFor="mint">Solana mint address</FieldLabel>
            <Input id="mint" value={mint} onChange={(e) => setMint(e.target.value)} placeholder="The token's address" className="font-mono text-sm" spellCheck={false} />
            {mint.trim() && !mintOk ? <FieldDescription className="text-destructive">That is not a Solana address.</FieldDescription> : null}
          </Field>
          <Field>
            <FieldLabel htmlFor="thesis">Thesis</FieldLabel>
            <Textarea id="thesis" value={thesis} onChange={(e) => setThesis(e.target.value)} placeholder="What will happen, and why now" rows={2} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field>
              <FieldLabel htmlFor="wrong">Wrong if</FieldLabel>
              <Input id="wrong" value={wrongIf} onChange={(e) => setWrongIf(e.target.value)} placeholder="Price or event" />
            </Field>
            <Field>
              <FieldLabel htmlFor="time">Time frame</FieldLabel>
              <Input id="time" value={time} onChange={(e) => setTime(e.target.value)} placeholder="24h" />
            </Field>
          </div>
        </FieldGroup>
        <pre className="mt-4 rounded-md border bg-card p-3 font-mono text-xs leading-relaxed whitespace-pre-wrap text-foreground">{text}</pre>
        <div className="mt-2 flex items-center justify-between gap-3">
          <span className={`font-mono text-xs ${text.length > 280 ? "text-destructive" : ""}`}>{text.length} / 280</span>
          {ready ? (
            <Button asChild className="h-11 sm:h-9">
              <a href={`https://x.com/intent/post?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer">
                Post on X
              </a>
            </Button>
          ) : (
            <Button disabled className="h-11 sm:h-9">
              Post on X
            </Button>
          )}
        </div>
        <p className="mt-2">Put your evidence in a reply under the post. A call is free. Wild calls get dropped and go on your record.</p>
      </Step>

      <Section title="A good call">
        <dl className="rounded-md border bg-card">
          {parts.map(([part, note], i) => (
            <div key={part} className={`grid gap-1 px-4 py-2.5 sm:grid-cols-[8rem_1fr] sm:px-5 ${i ? "perforated" : ""}`}>
              <dt className="text-sm font-medium">{part}</dt>
              <dd className="text-sm text-muted-foreground">{note}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          The bot judges what a call says, not how it is laid out. A tag with no token and direction gets a reply saying what is missing. After five of those,
          the handle is ignored for 7 days.
        </p>
      </Section>
    </SiteShell>
  )
}

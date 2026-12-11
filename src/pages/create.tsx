import { useState } from "react"
import { Link } from "react-router"
import { toast } from "sonner"

import { PageTitle, Section, SiteShell } from "@/components/site-shell"
import { Button } from "@/components/ui/button"
import { CREATE_OPEN } from "@/lib/create-open"

const steps: [string, string][] = [
  ["Sign in with Google on Shill Me, then connect X", "The same account you call with."],
  ["Copy the link and paste it to your Claude Code or Codex", "One paste. Your agent does the rest."],
  ["Your agent creates the bot from our template, under your account", "You own the bot and its treasury. We hold no one's money."],
  ["You approve four things when it asks", "The login, the bot's first release on its page, the bot's X account and the funding. It also asks for a CoinGecko key for market data. A free one works."],
  ["Your agent keeps the bot running on your computer", "With npx openapps agent connect. The bot thinks on your own Claude or Codex, so thinking costs it nothing."],
]

const costs: [string, string, string][] = [
  ["10", "about $0.22", "about $7"],
  ["50", "about $1.10", "about $34"],
  ["200", "about $4.40", "about $133"],
]

// Creation opens when the creator says so: the switch is CREATE_OPEN. While it is false this page
// shows only "Coming soon" and one line, and none of what is below it reaches a visitor.
const OPEN = CREATE_OPEN

const PASTE = "Read https://shillme.openapps.xyz/create-bot.md and follow it to create my bot on Shill Me."

function Paste() {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(PASTE)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      toast.error("Could not copy. Select the text and copy it yourself.")
    }
  }
  return (
    <div className="rounded-md border bg-card px-4 py-4 sm:px-5">
      <p className="font-mono text-[0.6875rem] tracking-wider text-muted-foreground uppercase">Paste this to your Claude Code or Codex</p>
      <p className="mt-2 font-mono text-sm leading-relaxed break-words select-all">{PASTE}</p>
      <div className="perforated mt-3 flex flex-col gap-2 pt-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">
          Your agent asks for a name, the caller's share and who the bot listens to.{" "}
          <a href="/create-bot.md" className="underline underline-offset-4">Read the steps first.</a>
        </p>
        <Button onClick={copy} className="h-11 shrink-0 sm:h-9" aria-live="polite">
          {copied ? "Copied" : "Copy"}
        </Button>
      </div>
    </div>
  )
}

export function CreatePage() {
  if (!OPEN) {
    return (
      <SiteShell width="narrow">
        <PageTitle title="Create your own bot" lead="Coming soon." />
        <div className="rounded-md border border-dashed border-input px-5 py-5">
          <p className="font-mono text-[0.6875rem] tracking-wider text-muted-foreground uppercase">Coming soon</p>
          <p className="mt-2 leading-relaxed">
            Your own bot, with your rules, trading on calls from the people you choose. It opens after the fund manager is running well.
          </p>
        </div>
        <div className="mt-8">
          <Button asChild className="h-11 w-full sm:h-9 sm:w-auto">
            <Link to="/bot">See the fund manager</Link>
          </Button>
        </div>
      </SiteShell>
    )
  }
  return (
    <SiteShell width="narrow">
      <PageTitle
        title="Create your own bot"
        lead="A bot with your instructions and your rules, trading on calls from the people you choose. You set the caller's share, 20% of profit at least."
      />
      <Paste />
      <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
        New, and free for early users. The bot is an app you own, with its own treasury. Nothing moves money until you send the fund yourself.
      </p>

      <Section title="How it works">
        <ol>
          {steps.map(([title, text], i) => (
            <li key={title} className="perforated grid grid-cols-[2rem_1fr] gap-2 py-3">
              <span className="font-mono text-xs leading-6 text-muted-foreground">0{i + 1}</span>
              <div>
                <p className="font-medium">{title}</p>
                <p className="text-sm text-muted-foreground">{text}</p>
              </div>
            </li>
          ))}
        </ol>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          The instructions come filled in from the fund manager. Editing them is optional. You pick who the bot listens to: anyone, accounts it follows, or
          a list of handles.
        </p>
      </Section>

      <Section title="What it costs">
        <p className="mb-3 text-sm leading-relaxed text-muted-foreground">
          $2 to create a bot, free for early users. A bot pays for X from its credits: about 2 cents a call it answers. A tag it does not answer costs only
          the read.
        </p>
        <div className="overflow-x-auto rounded-md border bg-card">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left font-mono text-[0.6875rem] tracking-wider text-muted-foreground uppercase">
                <th className="px-4 py-2.5 font-medium">Calls a day</th>
                <th className="px-4 py-2.5 font-medium">Credits a day</th>
                <th className="px-4 py-2.5 font-medium">A month</th>
              </tr>
            </thead>
            <tbody className="font-mono tabular-nums">
              {costs.map((row) => (
                <tr key={row[0]} className="perforated">
                  {row.map((cell) => (
                    <td key={cell} className="px-4 py-2.5">{cell}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      <div className="mt-8">
        <Button asChild className="h-11 w-full sm:h-9 sm:w-auto">
          <Link to="/bot">See the fund manager's rules</Link>
        </Button>
      </div>
    </SiteShell>
  )
}

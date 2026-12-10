import { Link } from "react-router"

import { PageTitle, Section, SiteShell } from "@/components/site-shell"
import { Button } from "@/components/ui/button"

const steps: [string, string][] = [
  ["Sign in on AgentCalls and connect X", "The same account you call with."],
  ["Copy the link and paste it to your Claude Code or Codex", "One paste. Your agent does the rest."],
  ["Your agent creates the bot from our template, under your account", "You own the bot and its treasury. We hold no one's money."],
  ["You approve three things when it asks", "The login, the bot's X account and the funding."],
  ["Your agent keeps the bot running on your computer", "With npx openapps agent connect. The bot thinks on your own Claude or Codex, so thinking costs it nothing."],
]

const costs: [string, string, string][] = [
  ["10", "about $0.22", "about $7"],
  ["50", "about $1.10", "about $34"],
  ["200", "about $4.40", "about $133"],
]

export function CreatePage() {
  return (
    <SiteShell width="narrow">
      <PageTitle
        title="Create your own bot"
        lead="A bot with your instructions and your rules, trading on calls from the people you choose. You set the caller's share, 20% of profit at least."
      />
      <div className="rounded-md border border-dashed border-input px-5 py-5">
        <p className="font-medium">Bot creation is not open yet.</p>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
          The official bot goes first, so the template you get has traded for real. This is how it will work. Until then you can{" "}
          <Link to="/call" className="underline underline-offset-4">call the official bot</Link>.
        </p>
      </div>

      <Section title="How it will work">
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
          The instructions come filled in from the official bot. Editing them is optional. You pick who the bot listens to: anyone, accounts it follows, or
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
          <Link to="/bot">See the official bot's rules</Link>
        </Button>
      </div>
    </SiteShell>
  )
}

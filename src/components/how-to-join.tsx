import { CopyIcon } from "lucide-react"
import { toast } from "sonner"

import { tweetUrl } from "@/components/film"
import { openJoin } from "@/components/join-card"
import { useLive } from "@/hooks/use-live"
import { useXLink } from "@/hooks/use-x-link"
import { GOAL_LINE } from "@/lib/shares"
import { BOT_HANDLE, OFFICIAL, notOpenYet, type Bot, type Stats } from "@/lib/data"

const short = (address: string) => `${address.slice(0, 4)}...${address.slice(-4)}`

/**
 * How to join, as the reference's last card. Step 1 is the whole of it: tag the bot on X. No sign-in is needed.
 * Step 2 is optional and only for claiming: sign in with Google and connect X, so the share a handle earned has a
 * wallet they withdraw their share to at the goal. After connecting, it shows the handle and that wallet.
 */
export function HowToJoin() {
  const bot = useLive<Bot>(`bots/${OFFICIAL}`)
  const { user, x, loading, error, disconnect } = useXLink()
  const handle = bot.data?.xHandle || BOT_HANDLE
  // Once the goal is recorded the bot stops: no call is taken, so the way to post one is off.
  const stats = useLive<Stats>(`stats/${OFFICIAL}`)
  const stopped = !!stats.data?.goalReachedAt
  // The gate is a switch the fund manager can turn back on: then only listed handles are read.
  const gated = notOpenYet(bot.data)
  const wallet = user?.address
  const copy = () =>
    wallet &&
    navigator.clipboard.writeText(wallet).then(
      () => toast.success("Wallet address copied"),
      () => toast.error("Could not copy")
    )

  return (
    <section className="join" id="join">
      <div className="jcard">
        <div className="in">
          <div className="kick" style={{ justifyContent: "center" }}>Final reel. How to join.</div>
          <h2 className="ru"><s>My trade.</s> <span>Our</span> trade.</h2>
          <ol className="two" aria-label="How to make a call">
            <li>
              <span className="n">1</span>
              <div>
                <h3>Tag @{handle} on X with a trade</h3>
                <p>That is the whole call. No sign-in. Name the token, say long or short. Or tag it in a reply under someone's thesis.</p>
                <p className="eg">@{handle} long $SOL, it's cooking</p>
              </div>
            </li>
            <li>
              <span className="n">2</span>
              <div>
                <h3>Claim your share <small>(optional)</small></h3>
                {loading ? (
                  <p>Checking your sign-in…</p>
                ) : x ? (
                  <>
                    <p>Claimed as @{x.handle}. Everything this handle earned is yours.</p>
                    <p className="act">
                      {wallet ? (
                        <button type="button" onClick={() => void copy()} className="tw inline-flex items-center gap-1 underline-offset-4 hover:underline" aria-label="Copy wallet address">
                          At the goal you withdraw to {short(wallet)} <CopyIcon className="size-3" />
                        </button>
                      ) : null}{" "}
                      <button type="button" onClick={() => void disconnect()} className="underline underline-offset-4">Disconnect</button>
                    </p>
                  </>
                ) : (
                  <>
                    <p>Your calls already count under your X handle. Signing in is only for the payout: sign in with Google, then connect X. Do it any time. You keep everything your handle earned before.</p>
                    <p className="act">
                      <button type="button" className="chip" onClick={openJoin}>{user ? "Connect X" : "Claim your share"}</button>
                    </p>
                  </>
                )}
              </div>
            </li>
          </ol>
          <a className="cta ru" href={tweetUrl(handle)} target="_blank" rel="noopener noreferrer" aria-disabled={stopped || undefined}>
            Tweet @{handle}
          </a>
          {error ? <p className="fine" style={{ color: "var(--destructive)", fontStyle: "normal" }}>{error}</p> : null}
          {stopped ? (
            <>
              <p className="fine" style={{ fontStyle: "normal", fontWeight: 700 }}>{GOAL_LINE}</p>
              <p className="fine">The goal is reached and the bot has stopped. The whole pot is paid out by share: sign in, connect X and withdraw your share yourself. Nobody else can take it.</p>
            </>
          ) : gated ? (
            <p className="fine">Calls are paused for now: the bot is reading a short list of accounts only.</p>
          ) : null}
          <p className="fine">The fund is real money and it can be lost. A call is not advice.</p>
        </div>
      </div>
    </section>
  )
}

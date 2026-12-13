import { useEffect, useRef, type ReactNode } from "react"

import { cn } from "@/lib/utils"

/** Whole dollars for the big numbers once they are large; cents while the pot is small. */
export function potUsd(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return "$-"
  const cents = value < 1000 && !Number.isInteger(value)
  return "$" + value.toLocaleString("en-US", { minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: cents ? 2 : 0 })
}

// ---------------------------------------------------------------- The rabbit

/** The rabbit in the fur hat, as drawn in the design reference (its svg "bun"). It sits on the top rule of the numbers. */
function Rabbit({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 120 96" aria-hidden="true">
      <ellipse cx="42" cy="34" rx="11" ry="34" fill="#f3ead7" stroke="#131110" strokeWidth="3" transform="rotate(-8 42 34)" />
      <ellipse cx="42" cy="36" rx="4.5" ry="24" fill="#cf1319" transform="rotate(-8 42 36)" />
      <ellipse cx="78" cy="34" rx="11" ry="34" fill="#f3ead7" stroke="#131110" strokeWidth="3" transform="rotate(10 78 34)" />
      <ellipse cx="78" cy="36" rx="4.5" ry="24" fill="#cf1319" transform="rotate(10 78 36)" />
      <ellipse cx="60" cy="100" rx="40" ry="34" fill="#f3ead7" stroke="#131110" strokeWidth="3" />
      <path d="M22 78Q60 44 98 78L98 86L22 86Z" fill="#131110" />
      <path d="M60 60l2.6 6.6 7 .4-5.4 4.5 1.8 6.8-6-3.8-6 3.8 1.8-6.8-5.4-4.5 7-.4Z" fill="#cf1319" />
      <path d="M40 93q6-5 12 0M68 93q6-5 12 0" fill="none" stroke="#131110" strokeWidth="3" strokeLinecap="round" />
    </svg>
  )
}

// ---------------------------------------------------------------- The four numbers

function Stat({ big, small, red }: { big: ReactNode; small: string; red?: boolean }) {
  return (
    <div className="flex items-baseline gap-3 border-t-2 border-foreground py-2 lg:py-2.5">
      <div className={cn("font-heading text-[2.5rem] leading-none tabular-nums sm:text-5xl lg:text-[3.25rem]", red && "text-primary")}>{big}</div>
      <div className="text-sm leading-tight font-bold uppercase sm:text-base">{small}</div>
    </div>
  )
}

/** Right of the title: the live pot, the goal, what is paid out, what it costs. The rabbit peeks over the top. */
export function PotNumbers({ pot }: { pot: number | null }) {
  return (
    <div className="min-[901px]:pt-20">
      <div className="relative border-b-2 border-foreground">
        <Rabbit className="bun" />
        <span className="bunt">Our pot.</span>
        <Stat big={pot == null ? "$-" : potUsd(pot)} small="in the people's pot" red />
        <Stat big="$100,000" small="the goal" />
        <Stat big="100%" small="paid out at the goal" />
        <Stat big="$0" small="to join" />
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- The animated row

const TWEET = "long $SOL, it's cooking"

/**
 * How it works, in three steps that play by themselves: a tweet types itself, the bot approves it and the line draws up,
 * and the caller's share grows. This is the design reference's animation, copied as it is: the same markup, the same
 * styles (index.css, under .flw) and the same clock, a 9 second loop. The numbers in it are an example, not the record.
 */
export function HowRow({ handle }: { handle: string }) {
  const root = useRef<HTMLDivElement>(null)
  const typed = useRef<HTMLSpanElement>(null)
  const gain = useRef<HTMLElement>(null)
  const share = useRef<HTMLElement>(null)
  const worth = useRef<HTMLElement>(null)

  useEffect(() => {
    const ig = root.current, ty = typed.current, pc = gain.current, sv = share.current, w3 = worth.current
    if (!ig || !ty || !pc || !sv || !w3) return
    const R = [...ig.querySelectorAll(".rw")]
    if (matchMedia("(prefers-reduced-motion:reduce)").matches) {
      ig.className = "flw a2 st2 a3 a4"
      R.forEach((r) => r.classList.add("on", "cx", "co"))
      ty.textContent = TWEET
      pc.textContent = "+31.4%"
      sv.textContent = "2.0%"
      w3.textContent = "$2,000"
      return
    }
    let live = true
    const T: number[] = []
    const at = (ms: number, f: () => void) => T.push(window.setTimeout(f, ms))
    const tween = (ms: number, f: (k: number) => void) => {
      const t0 = performance.now()
      const g = (t: number) => {
        if (!live) return
        const k = Math.min(1, (t - t0) / ms)
        f(1 - Math.pow(1 - k, 3))
        if (k < 1) requestAnimationFrame(g)
      }
      g(t0)
    }
    const strike = (r: Element) => {
      r.classList.add("cx")
      at(240, () => r.classList.add("co"))
    }
    const loop = () => {
      T.forEach(clearTimeout)
      T.length = 0
      ig.className = "flw"
      R.forEach((r) => r.classList.remove("on", "cx", "co"))
      ty.textContent = ""
      pc.textContent = "+0.0%"
      sv.textContent = "1.2%"
      w3.textContent = "$1,200"
      at(80, () => {
        R[0].classList.add("on")
        let k = 0
        const iv = window.setInterval(() => {
          ty.textContent = TWEET.slice(0, ++k)
          if (k >= TWEET.length) clearInterval(iv)
        }, 50)
        T.push(iv)
      })
      at(1500, () => {
        R[1].classList.add("on")
        ig.classList.add("a2")
      })
      at(1900, () => {
        ig.classList.add("st2")
        strike(R[1])
      })
      at(2500, () => {
        ig.classList.add("a3")
        tween(1800, (k) => (pc.textContent = "+" + (31.4 * k).toFixed(1) + "%"))
      })
      at(4400, () => {
        R[2].classList.add("on")
        ig.classList.add("a4")
        tween(900, (k) => {
          sv.textContent = (1.2 + 0.8 * k).toFixed(1) + "%"
          w3.textContent = "$" + Math.round(1200 + 800 * k).toLocaleString("en-US")
        })
        strike(R[2])
      })
      at(9000, loop)
    }
    loop()
    return () => {
      live = false
      // A timeout id and an interval id are cleared the same way.
      T.forEach(clearTimeout)
    }
  }, [])

  return (
    <div
      ref={root}
      className="flw"
      role="img"
      aria-label="You tweet a trade at the AI. It approves and trades it with the pot. The trade goes up 31.4 percent, and your share of the pot grows from 1.2 to 2.0 percent, worth $2,000 at the goal."
    >
      <div className="f rw">
        <span className="tg"><em>1</em>Your tweet</span>
        <div className="fb"><i className="xm">𝕏</i><u>@{handle}</u>&nbsp;<span ref={typed} /><i className="car" /></div>
      </div>
      <i className="ar2 a-1" />
      <div className="f rw">
        <span className="tg"><em>2</em><span className="yw">Your<i /></span><span className="ow">Our</span> trade</span>
        <div className="fb">
          <i className="xm">𝕏</i><span className="bh">@{handle}</span><b className="stamp2">Approved</b>
          <span className="ch3">
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
              <line x1="0" x2="100" y1="88" y2="88" stroke="#5a5247" strokeOpacity=".6" strokeDasharray="2 3" vectorEffect="non-scaling-stroke" />
              <path d="M0 88L7 80L13 86L20 72L27 77L34 62L41 68L48 52L55 58L63 42L70 47L78 30L85 35L92 18L100 8" fill="none" stroke="#0b7a41" strokeWidth="3" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
            </svg>
          </span>
          <b className="pc3" ref={gain}>+0.0%</b>
        </div>
      </div>
      <i className="ar2 a-2" />
      <div className="f rw">
        <span className="tg"><em>3</em><span className="yw">Your<i /></span><span className="ow">Our</span> win</span>
        <div className="fb"><span className="ys">your share</span><b className="sv" ref={share}>1.2%</b><span className="wr">= <b ref={worth}>$1,200</b></span></div>
      </div>
    </div>
  )
}

/** The red arrow under the opening. It bounces upward only; a press scrolls to the pot. */
export function DownArrow({ to }: { to: string }) {
  const go = () => document.getElementById(to)?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" })
  return (
    <button type="button" onClick={go} aria-label="Scroll to the people's pot" className="mx-auto mt-7 hidden h-12 w-14 items-center justify-center text-primary motion-safe:animate-[hop_1.4s_infinite] md:flex">
      <svg viewBox="0 0 44 26" className="h-7 w-12" aria-hidden>
        <path d="M3 3l19 19L41 3" fill="none" stroke="currentColor" strokeWidth="6" strokeLinejoin="miter" strokeLinecap="butt" />
      </svg>
    </button>
  )
}

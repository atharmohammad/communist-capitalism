import { useEffect, useRef, useState, type ReactNode } from "react"

import { cn } from "@/lib/utils"

/** Whole dollars for the big numbers once they are large; cents while the pot is small. */
export function potUsd(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return "$-"
  const cents = value < 1000 && !Number.isInteger(value)
  return "$" + value.toLocaleString("en-US", { minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: cents ? 2 : 0 })
}

// ---------------------------------------------------------------- The rabbit

/** The rabbit in the fur hat. It peeks over the top rule of the numbers and says whose pot it is. */
function Rabbit({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 96" className={className} aria-hidden>
      {/* ears */}
      <path d="M40 44 L33 4 Q42 0 47 8 L52 40 Z" fill="#efe6d3" stroke="#131110" strokeWidth="4" strokeLinejoin="miter" />
      <path d="M80 44 L87 4 Q78 0 73 8 L68 40 Z" fill="#efe6d3" stroke="#131110" strokeWidth="4" strokeLinejoin="miter" />
      <path d="M41 34 L38 12 L44 14 L47 34 Z" fill="#cf1319" />
      <path d="M79 34 L82 12 L76 14 L73 34 Z" fill="#cf1319" />
      {/* fur hat */}
      <rect x="22" y="34" width="76" height="26" fill="#131110" />
      <rect x="10" y="48" width="20" height="26" fill="#131110" />
      <rect x="90" y="48" width="20" height="26" fill="#131110" />
      <path d="M60 38 l2.6 6.4 6.9 .5 -5.3 4.4 1.7 6.7 -5.9 -3.7 -5.9 3.7 1.7 -6.7 -5.3 -4.4 6.9 -.5z" fill="#cf1319" />
      {/* face, cut off by the rule it looks over */}
      <rect x="28" y="60" width="64" height="40" fill="#efe6d3" stroke="#131110" strokeWidth="4" />
      <rect x="42" y="72" width="8" height="10" fill="#131110" />
      <rect x="70" y="72" width="8" height="10" fill="#131110" />
      <path d="M55 88 h10 l-5 6 z" fill="#cf1319" />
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
    <div className="relative md:pt-20">
      <div className="pointer-events-none absolute top-0 right-2 hidden items-start gap-2 md:flex">
        <div className="relative mt-2 border-2 border-foreground bg-card px-2.5 pt-1 pb-0.5 font-heading text-xl leading-none tracking-wide">
          OUR POT.
          <span className="absolute top-full right-3 size-0 border-x-[7px] border-t-[9px] border-x-transparent border-t-foreground" />
        </div>
        <Rabbit className="h-20 w-[6.25rem]" />
      </div>
      <div className="border-b-2 border-foreground">
        <Stat big={pot == null ? "$-" : potUsd(pot)} small="in the people's pot" red />
        <Stat big="$100,000" small="the goal" />
        <Stat big="100%" small="paid out at the goal" />
        <Stat big="$0" small="to join" />
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- The animated row

const LOOP_MS = 11000

function useReducedMotion() {
  const [reduced, setReduced] = useState(() => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches)
  useEffect(() => {
    const query = matchMedia("(prefers-reduced-motion: reduce)")
    const on = () => setReduced(query.matches)
    query.addEventListener("change", on)
    return () => query.removeEventListener("change", on)
  }, [])
  return reduced
}

/** Milliseconds into the loop, updated about 30 times a second while the row is on screen. With reduced motion it rests on the finished picture. */
function useLoop(reduced: boolean) {
  const ref = useRef<HTMLDivElement>(null)
  const [t, setT] = useState(reduced ? LOOP_MS : 0)
  useEffect(() => {
    if (reduced) {
      setT(LOOP_MS)
      return
    }
    let frame = 0
    let start = performance.now()
    let last = 0
    let seen = true
    const observer = new IntersectionObserver(([entry]) => (seen = entry.isIntersecting))
    if (ref.current) observer.observe(ref.current)
    const step = (now: number) => {
      frame = requestAnimationFrame(step)
      if (!seen || now - last < 33) return
      last = now
      if (now - start >= LOOP_MS) start = now
      setT(now - start)
    }
    frame = requestAnimationFrame(step)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
    }
  }, [reduced])
  return { ref, t }
}

const span = (t: number, from: number, to: number) => Math.min(1, Math.max(0, (t - from) / (to - from)))
const ease = (p: number) => 1 - Math.pow(1 - p, 3)

function XMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <path fill="currentColor" d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  )
}

/** "Your" struck through, "Our" written in beside it. `p` runs 0 to 1 as the strike is made. */
function Ours({ p }: { p: number }) {
  return (
    <>
      <span className="relative inline-block">
        Your
        <span className="absolute top-[46%] left-[-6%] h-[3px] origin-left -rotate-6 bg-primary" style={{ width: `${112 * p}%` }} />
      </span>{" "}
      <span className="inline-block -rotate-3 text-primary" style={{ opacity: p }}>
        Our
      </span>
    </>
  )
}

function Step({ n, title, children }: { n: number; title: ReactNode; children: ReactNode }) {
  return (
    <li className="min-w-0 flex-1">
      <h3 className="flex items-baseline gap-2 text-[1.375rem] leading-none whitespace-nowrap lg:text-2xl">
        <span className="text-[1.75rem] text-primary lg:text-[2rem]">{n}</span>
        <span>{title}</span>
      </h3>
      <div className="mt-2.5 h-[5.25rem]">{children}</div>
    </li>
  )
}

function Arrow() {
  return (
    <li className="hidden shrink-0 self-center px-1 text-primary md:block" aria-hidden>
      <svg viewBox="0 0 48 24" className="h-6 w-12">
        <path d="M0 9h32V0l16 12-16 12v-9H0z" fill="currentColor" />
      </svg>
    </li>
  )
}

/**
 * How it works, as one unboxed row that plays by itself: a tweet types itself, the bot approves it and the line
 * draws up, and the caller's share grows. The numbers in it are an example, not the record.
 */
export function HowRow({ handle }: { handle: string }) {
  const reduced = useReducedMotion()
  const { ref, t } = useLoop(reduced)
  const tweet = `@${handle} long $SOL, volume is waking up`
  const typed = tweet.slice(0, Math.round(tweet.length * span(t, 400, 2900)))
  const strike2 = span(t, 3000, 3500)
  const stamp = span(t, 3500, 3750)
  const draw = ease(span(t, 3900, 6100))
  const strike3 = span(t, 6200, 6700)
  const grow = ease(span(t, 6700, 8600))
  const sum = span(t, 8500, 8900)
  // The example: a +20% trade, and a share of 2% of the $100,000.
  const linePts: [number, number][] = [[0, 34], [14, 30], [26, 32], [40, 22], [52, 25], [66, 13], [78, 15], [100, 3]]
  const total = linePts.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - linePts[i][0], p[1] - linePts[i][1]), 0)
  return (
    <div ref={ref} role="img" aria-label={`How it works. 1: you tweet @${handle} a trade. 2: the bot approves it and makes the trade from our pot. 3: a win grows your share of the pot. The numbers shown are an example.`}>
      <ol className="flex flex-col gap-6 md:flex-row md:items-start md:gap-5 lg:gap-8" aria-hidden>
        <Step n={1} title="Your tweet">
          <div className="flex gap-2.5">
            <XMark className="mt-0.5 size-6 shrink-0" />
            <p className="text-lg leading-snug font-bold break-words">
              {typed}
              {reduced || typed.length === tweet.length ? null : <span className="ml-0.5 inline-block h-[1.1em] w-[3px] translate-y-[0.18em] bg-primary animate-[caret_0.8s_steps(1)_infinite]" />}
            </p>
          </div>
        </Step>
        <Arrow />
        <Step n={2} title={<><Ours p={strike2} /> trade</>}>
          <div className="flex items-center gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="truncate text-base font-bold">@{handle}</span>
                <span
                  className="stamp text-primary"
                  style={{ opacity: stamp ? 1 : 0, transform: `rotate(-6deg) scale(${stamp ? 2 - stamp : 2})` }}
                >
                  Approved
                </span>
              </div>
              <div className="mt-1 font-heading text-[2.5rem] leading-none text-success tabular-nums">+{Math.round(20 * draw)}%</div>
            </div>
            <svg viewBox="0 0 100 36" preserveAspectRatio="none" className="h-16 min-w-0 flex-1 overflow-visible">
              <line x1="0" x2="100" y1="34" y2="34" stroke="#131110" strokeWidth="2" vectorEffect="non-scaling-stroke" />
              <polyline
                points={linePts.map((p) => p.join(",")).join(" ")}
                fill="none"
                stroke="#17803d"
                strokeWidth="4"
                strokeLinejoin="miter"
                vectorEffect="non-scaling-stroke"
                pathLength={total}
                strokeDasharray={total}
                strokeDashoffset={total * (1 - draw)}
              />
            </svg>
          </div>
        </Step>
        <Arrow />
        <Step n={3} title={<><Ours p={strike3} /> win</>}>
          <div className="text-sm font-bold uppercase">Your share of the pot</div>
          <div className="mt-1 flex items-center gap-3">
            <div className="h-7 min-w-0 flex-1 border-2 border-foreground bg-card">
              <div className="h-full bg-primary" style={{ width: `${4 + 30 * grow}%` }} />
            </div>
            <div className="w-[3.75rem] shrink-0 text-right font-heading text-2xl leading-none tabular-nums">{(2 * grow).toFixed(1)}%</div>
          </div>
          <div className="mt-1.5 font-heading text-[1.75rem] leading-none text-success" style={{ opacity: sum }}>
            = $2,000 <span className="font-sans text-xs font-bold text-foreground uppercase">at the goal</span>
          </div>
        </Step>
      </ol>
      <p className="mt-1 text-[0.6875rem] text-muted-foreground uppercase md:text-right">An example. A share is paid only if the pot reaches $100,000.</p>
    </div>
  )
}

/** The red arrow under the opening. It bounces upward only; a press scrolls to the pot. */
export function DownArrow({ to }: { to: string }) {
  const go = () => document.getElementById(to)?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" })
  return (
    <button type="button" onClick={go} aria-label="Scroll to the people's pot" className="mx-auto mt-2 hidden h-12 w-14 items-center justify-center text-primary motion-safe:animate-[hop_1.4s_infinite] md:flex">
      <svg viewBox="0 0 44 26" className="h-7 w-12" aria-hidden>
        <path d="M3 3l19 19L41 3" fill="none" stroke="currentColor" strokeWidth="6" strokeLinejoin="miter" strokeLinecap="butt" />
      </svg>
    </button>
  )
}

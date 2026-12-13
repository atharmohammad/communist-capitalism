import { useEffect, useMemo, useRef, useState } from "react"

import { useLive } from "@/hooks/use-live"
import { potUsd, type Call, type Caller, type Stats, type Trade } from "@/lib/data"
import { potNow, potSeries, potStart, type PotPoint } from "@/lib/pot"

const GOAL = 100_000
const STOPS = [100, 1_000, 10_000, 100_000]
/** The newest calls the chart names. Older ones are still in the line. */
const MARKS = 5

type Mark = { x: number; y: number; kind: "" | "took" | "live"; token: string; word: string }

/** Where the pot stood at a moment: the last recorded value at or before it. */
function valueAt(line: PotPoint[], t: number, fallback: number): number {
  let v = fallback
  for (const p of line) {
    if (p.t > t) break
    v = p.v
  }
  return v
}

/** "$10.05" for a small pot, "$1,250" for a large one: the labels on the chart's left edge. */
function axisUsd(v: number, cents: boolean): string {
  return "$" + v.toLocaleString("en-US", { minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: cents ? 2 : 0 })
}

function markOf(call: Call, trade: Trade | undefined): Pick<Mark, "kind" | "word"> {
  if (trade?.status === "closed") return { kind: "took", word: (trade.pnlUsd ?? 0) > 0 ? "win" : "loss" }
  if (trade?.status === "closing") return { kind: "took", word: "closing" }
  if (trade?.status === "open" || call.status === "taken") return { kind: "live", word: "open" }
  if (call.status === "dropped") return { kind: "", word: "denied" }
  if (call.status === "closed") return { kind: "took", word: "closed" }
  return { kind: "", word: "in review" }
}

/**
 * The pot over time, from the record: what it started with, moved by every trade as its price moved and kept at each
 * result. The newest calls are marked where they came in, evenly spaced, and the line between two marks is that stretch
 * of time. Nothing here is drawn for looks: with no trade yet the line is flat at the start.
 */
function PotChart({ trades, calls, older, start, now }: { trades: Trade[]; calls: Call[]; older: boolean; start: number; now: number }) {
  const box = useRef<HTMLDivElement>(null)
  const [phase, setPhase] = useState<"drawn" | "hold" | "go">("drawn")
  const [waiting, setWaiting] = useState(false)

  const view = useMemo(() => {
    const line = potSeries(trades, start)
    const clock = Math.max(Math.floor(Date.now() / 1000), line[line.length - 1]?.t ?? 0)
    const shown = [...calls].sort((a, b) => a.createdAt - b.createdAt).slice(-MARKS)
    const all = !older
    const firstT = Math.min(shown[0]?.createdAt ?? clock, line[0]?.t ?? clock)
    // The window opens at the start of the record, or just before the oldest call it names.
    const t0 = firstT - 1
    const v0 = all ? start : valueAt(line, t0, start)
    const n = shown.length
    const nodes = [{ t: t0, x: 0 }, ...shown.map((c, i) => ({ t: Math.max(c.createdAt, t0 + 1 + i), x: ((i + 1) / (n + 0.65)) * 100 })), { t: Math.max(clock, t0 + n + 2), x: 100 }]
    const xAt = (t: number) => {
      if (t <= nodes[0].t) return 0
      for (let i = 1; i < nodes.length; i++) {
        if (t <= nodes[i].t) {
          const a = nodes[i - 1], b = nodes[i]
          return a.x + ((t - a.t) / Math.max(1, b.t - a.t)) * (b.x - a.x)
        }
      }
      return 100
    }
    const pts: PotPoint[] = [{ t: t0, v: v0 }, ...line.filter((p) => p.t > t0), { t: nodes[nodes.length - 1].t, v: now }]
    const values = pts.map((p) => p.v)
    const reach = Math.max(...values.map((v) => Math.abs(v - v0)))
    const half = Math.max(reach * 1.3, Math.abs(v0) * 0.01, 0.05)
    const yAt = (v: number) => ((v0 + half - v) / (2 * half)) * 100
    const cents = half < 20
    const d = "M" + pts.map((p) => `${xAt(p.t).toFixed(2)},${yAt(p.v).toFixed(2)}`).join(" L")
    const byCall = new Map(trades.map((t) => [t.callId, t]))
    const marks: Mark[] = shown.map((c, i) => ({
      x: nodes[i + 1].x,
      y: yAt(valueAt(pts, nodes[i + 1].t, v0)),
      token: String(c.token ?? "call").replace(/^\$/, ""),
      ...markOf(c, byCall.get(c.id)),
    }))
    // The "now" label sits clear above the last stretch of the line, so it never covers it.
    const tail = Math.min(...pts.filter((p) => xAt(p.t) >= 76).map((p) => yAt(p.v)), yAt(now))
    return { d, marks, all, yNow: tail, top: axisUsd(v0 + half, cents), mid: axisUsd(v0, cents), low: axisUsd(v0 - half, cents) }
  }, [trades, calls, older, start, now])

  // The line is drawn by default. It replays once, the first time the reader scrolls it into view (as in the reference).
  useEffect(() => {
    const el = box.current
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return
    let io: IntersectionObserver | null = null
    let timer = 0
    const arm = () => {
      window.removeEventListener("scroll", arm)
      const r = el.getBoundingClientRect()
      if (r.top < window.innerHeight && r.bottom > 0) return
      setPhase("hold")
      setWaiting(true)
      io = new IntersectionObserver(
        (es) => {
          if (!es[0].isIntersecting) return
          io?.disconnect()
          setPhase("go")
          timer = window.setTimeout(() => setWaiting(false), 1500)
        },
        { threshold: 0.45 }
      )
      io.observe(el)
    }
    window.addEventListener("scroll", arm, { passive: true })
    return () => {
      window.removeEventListener("scroll", arm)
      io?.disconnect()
      clearTimeout(timer)
    }
  }, [])

  const said = view.marks.map((m) => `${m.token} ${m.word}`).join(", ")
  return (
    <div
      ref={box}
      className={"chart" + (waiting ? " wait" : "")}
      role="img"
      aria-label={`Line chart of the pot over time. It started at ${potUsd(start)} and is ${potUsd(now)} now.${said ? ` The newest calls: ${said}.` : ""}`}
    >
      <div className="plot">
        <div className="gl" style={{ top: 0 }}><span>{view.top}</span></div>
        <div className="gl mid" style={{ top: "50%" }}><span>{view.mid}</span></div>
        <div className="gl" style={{ top: "100%", border: 0 }}><span>{view.low}</span></div>
        <div className="yax" />
        <div className="axis" />
        {view.marks.map((m, i) => (
          <div key={i} className={"mk " + m.kind} style={{ left: `${m.x}%`, top: `${m.y}%` }}>
            <span>{m.token}<i>{m.word}</i></span>
          </div>
        ))}
        <svg className={"draw" + (phase === "hold" ? " hold" : phase === "go" ? " go" : "")} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <path d={view.d} />
        </svg>
        <div className={"now" + (view.yNow < 16 ? " under" : "")} style={{ top: `${view.yNow}%` }}>{potUsd(now)} now</div>
        <div className="x0">{view.all ? "Start" : "Earlier"}</div>
      </div>
    </div>
  )
}

/** How far along the road the pot is: the stops are ten times apart, so the rail is a log scale from $100 to $100,000. */
function railAt(pot: number): number {
  if (pot <= STOPS[0]) return 0
  return Math.min(1, Math.log10(pot / STOPS[0]) / Math.log10(GOAL / STOPS[0])) * 100
}

/** The people's pot: the live total, its real line, the road to $100,000 and four figures. */
export function PotReport({ stats, open, loading }: { stats: Stats | null | undefined; open: Trade[]; loading: boolean }) {
  // The newest closed trades carry the line's past; the newest calls are its marks.
  const closed = useLive<Trade[]>("trades", { filter: { status: "closed" }, sort: { closedAt: -1 }, limit: 100 })
  const calls = useLive<Call[]>("calls", { sort: { createdAt: -1 }, limit: MARKS + 1 })
  const callers = useLive<Caller[]>("callers", { limit: 500 })
  const all = useMemo(() => [...(closed.data ?? []), ...open], [closed.data, open])
  const now = potNow(stats, open)
  const start = potStart(stats, open)
  const comrades = (callers.data ?? []).filter((c) => (c.calls ?? 0) > 0 || (c.score ?? 0) > 0).length
  const text = loading || now == null ? "$-" : potUsd(now)
  const total = stats?.calls ?? null
  // The chart names at most MARKS calls; one more is read only to know whether older ones exist.
  const marks = useMemo(() => (calls.data ?? []).slice(0, MARKS), [calls.data])
  const older = (calls.data?.length ?? 0) > MARKS
  const ready = now != null && start != null && closed.data !== undefined && calls.data !== undefined
  const reached = STOPS.filter((s) => (now ?? 0) >= s).pop()

  return (
    <div className="pot">
      <div className="in">
        <div className="pot-top">
          <div className="total">
            <div className="lab">In the pot now</div>
            <div className="val" style={{ "--len": Math.max(4, text.length) } as React.CSSProperties}>{text}</div>
            <div className="sub">Real money. One pot. Goal: $100,000.</div>
          </div>
          <div className="plate">
            <div className="hd">
              <span>The pot over time</span>
              <span>{total == null ? "" : `${total} ${total === 1 ? "call" : "calls"} so far`}</span>
            </div>
            {ready ? (
              <PotChart trades={all} calls={marks} older={older} start={start} now={now} />
            ) : (
              <div className="chart" aria-hidden="true" />
            )}
          </div>
        </div>
        <div className="rail">
          <div className="hd">
            <span>The road to payday</span>
            <span><b>{text}</b> of $100,000</span>
          </div>
          <div className="track" role="progressbar" aria-label="The pot against the goal" aria-valuemin={0} aria-valuemax={GOAL} aria-valuenow={Math.round(now ?? 0)}>
            <i className="here" style={{ left: `${railAt(now ?? 0)}%` }} />
          </div>
          <div className="stops">
            {STOPS.map((s, i) => (
              <span key={s} className={s === reached ? "at" : undefined} style={{ left: `${(i / (STOPS.length - 1)) * 100}%` }}>{potUsd(s)}</span>
            ))}
          </div>
        </div>
        <div className="stats">
          <div>Started with <b>{start == null ? "-" : potUsd(start)}</b></div>
          <div><b>{stats ? (stats.wins ?? 0) : "-"}</b> {stats?.wins === 1 ? "call" : "calls"} won</div>
          <div><b>{callers.data ? comrades : "-"}</b> {comrades === 1 ? "comrade" : "comrades"}</div>
          <div><b>All of it</b> paid out at the goal</div>
        </div>
      </div>
    </div>
  )
}

import type { MediaTimingRun, Window } from '../mediaTiming'
import type { TimelineSeriesPoint } from '../types'

type Trace = {
  packetsMs: number[]
  loopLag: TimelineSeriesPoint[]
  alignmentMs: number
}

// The local observer reports each interval at the time of the later send.
export function timingRun(id: string, trace: Trace): MediaTimingRun {
  const { packetsMs, loopLag, alignmentMs } = trace
  return {
    id,
    label: id,
    durationMs: Math.max(packetsMs.at(-1) ?? 0, loopLag.at(-1)?.t_rel_ms ?? 0),
    send: packetsMs.slice(1).map((t_rel_ms, i) => ({
      t_rel_ms, value: t_rel_ms - packetsMs[i],
    })),
    loop: loopLag,
    sameClock: true, // Both synthetic series use offsets from the same run start.
    alignmentMs,
  }
}

export function sinceSend(packets: number[], ms: number) {
  for (let i = packets.length - 1; i >= 0; i -= 1) {
    if (packets[i] <= ms) return ms - packets[i]
  }
  return null
}

export function clamp(ms: number, view: Window) {
  return Math.max(view.startMs, Math.min(view.endMs, ms))
}

export function duration(span: Window) {
  return span.endMs - span.startMs
}

export function seconds(ms: number) {
  return (ms / 1000).toFixed(3) + ' s'
}

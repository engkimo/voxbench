import type { TimelineSeriesPoint } from './types'

export type MediaTimingRun = {
  id: string
  label: string
  durationMs: number
  send: TimelineSeriesPoint[]
  loop: TimelineSeriesPoint[]
  sameClock: boolean
  alignmentMs?: number | null
}

export type Window = { startMs: number; endMs: number }
export type Candidate = { send: Window; loop: Window; overlap: Window }

export const RTP_GAP_MS = 100
export const LOOP_DELAY_MS = 50
export const MIN_OVERLAP_MS = 20

function span(point: TimelineSeriesPoint): Window {
  return { startMs: point.t_rel_ms - point.value, endMs: point.t_rel_ms }
}

export function summarize(run: MediaTimingRun) {
  const gaps = run.send.filter((point) => point.value >= RTP_GAP_MS)
  const stalls = run.loop.filter((point) => point.value >= LOOP_DELAY_MS).map(span)
  const longestStallMs = stalls.reduce((max, stall) => Math.max(max, stall.endMs - stall.startMs), 0)
  let stallIndex = 0
  let overlappingGaps = 0
  let candidate: Candidate | null = null
  if (run.sameClock) {
    for (const gap of gaps) {
      const send = span(gap)
      while (stallIndex < stalls.length && stalls[stallIndex].endMs <= send.startMs) stallIndex += 1
      let best: Candidate | null = null
      for (let index = stallIndex; index < stalls.length; index += 1) {
        const loop = stalls[index]
        // Samples are ordered by end. A later, longer stall can start before this one.
        if (loop.endMs - longestStallMs >= send.endMs) break
        const overlap = {
          startMs: Math.max(send.startMs, loop.startMs),
          endMs: Math.min(send.endMs, loop.endMs),
        }
        const duration = overlap.endMs - overlap.startMs
        if (duration >= MIN_OVERLAP_MS && (!best || duration > best.overlap.endMs - best.overlap.startMs)) {
          best = { send, loop, overlap }
        }
      }
      if (best) {
        overlappingGaps += 1
        if (!candidate || gap.value > candidate.send.endMs - candidate.send.startMs) candidate = best
      }
    }
  }
  return { longGaps: gaps.length, overlappingGaps, candidate }
}

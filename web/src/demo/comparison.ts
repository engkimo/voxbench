import { summarize } from '../mediaTiming'
import fixture from './fixture.json'
import { timingRun } from './trace'

function call(id: string, trace: typeof fixture.stalled) {
  const run = timingRun(id, trace)
  return { ...run, ...summarize(run), packets: trace.packetsMs }
}

export const calls = [call('A', fixture.stalled), call('B', fixture.baseline)]
export const full = { startMs: 0, endMs: Math.max(...calls.map(run => run.durationMs)) }
export const gap = calls[0].candidate

// Use the same padding as the local inspector, rounded out to a readable ruler.
export const detail = gap ? {
  startMs: Math.max(0, Math.floor((gap.send.startMs - 500) / 500) * 500),
  endMs: Math.min(full.endMs, Math.ceil((Math.max(gap.send.endMs, gap.loop.endMs) + 500) / 500) * 500),
} : full

export type Translate = (english: string, japanese: string) => string
export type Signal = 'send' | 'loop' | 'overlap'

export function signalLabel(t: Translate, key: Signal) {
  switch (key) {
    case 'send': return t('RTP send interval', 'RTP 送出間隔')
    case 'loop': return t('Event-loop delay', 'イベントループ遅延')
    case 'overlap': return t('Overlap', '重なり')
  }
}

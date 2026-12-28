import { Activity, ChevronDown, ChevronLeft, ChevronRight, MoveHorizontal } from 'lucide-react'
import type { Window } from '../mediaTiming'
import { calls, detail, full, gap, signalLabel, type Signal, type Translate } from './comparison'
import { clamp, duration, seconds, sinceSend } from './trace'

type Props = {
  t: Translate
  cursor: number
  seek: (ms: number) => void
  zoom: boolean
  toggleZoom: (enabled: boolean) => void
  signal: Signal | null
  showEvidence: () => void
}

function Tracks({ call, view, signal }: {
  call: typeof calls[number]
  view: Window
  signal: Signal | null
}) {
  const x = (ms: number) => (ms - view.startMs) * 1000 / duration(view)
  const narrow = view === full
  const trace = call.packets.filter(ms => ms >= view.startMs && ms <= view.endMs)
    .map(ms => 'M' + x(ms).toFixed(2) + ' 9v36').join('')
  const selected = signal && call.candidate?.[signal]
  return (
    <svg className="tracks" viewBox="0 0 1000 94" preserveAspectRatio="none" aria-hidden="true">
      <path d="M0 27H1000M0 75H1000" stroke="#324454" strokeDasharray="3 5" />
      {selected && (
        <rect className={'band ' + signal} x={x(selected.startMs)} width={x(selected.endMs) - x(selected.startMs)}
          y={signal === 'loop' ? 55 : 2} height={signal === 'overlap' ? 90 : signal === 'loop' ? 37 : 50} />
      )}
      <path d={trace} stroke="#4de1c8" strokeWidth={narrow ? 0.84 : 3.2} strokeLinecap="round" />
      {call.loop.map(point => {
        const end = x(point.t_rel_ms)
        const start = x(point.t_rel_ms - point.value)
        const wide = end - start > 8
        return (
          <rect key={point.t_rel_ms} fill="#ffb962" x={start} y={wide ? 65 : 69}
            width={Math.max(narrow ? 2 : 4, end - start)} height={wide ? 20 : 12} rx="2" />
        )
      })}
      {signal && call.candidate && (
        <path d={'M' + x(call.candidate.send.startMs) + ' 21v12 M' + x(call.candidate.send.startMs) +
          ' 27H' + x(call.candidate.send.endMs) + 'm0 -6v12'} stroke="#7dffeb" strokeWidth="1.5" />
      )}
    </svg>
  )
}

export function Timeline({ t, cursor, seek, zoom, toggleZoom, signal, showEvidence }: Props) {
  const view = zoom ? detail : full
  const fraction = (cursor - view.startMs) / duration(view)
  const step = (delta: number) => seek(clamp(cursor + delta, view))
  const clock = seconds(cursor)
  const tickCount = 4
  const labels = [t('Test call', 'テスト通話'), t('Baseline', '基準通話')]
  return (
    <section className="timeline" aria-labelledby="timeline-title">
      <div className="chart-head">
        <h2 id="timeline-title"><Activity size={20} />{t('Timeline', 'タイムライン')}</h2>
        <div className="segmented">
          <button aria-pressed={!zoom} onClick={() => toggleZoom(false)}>{t('Full call', '全体')}</button>
          <button aria-pressed={zoom} disabled={!gap} onClick={() => toggleZoom(true)}>{t('Close-up', '拡大')}</button>
        </div>
      </div>
      <div className="plot" id="timing-plot">
        <div className="track-labels">
          {calls.map((call, i) => (
            <div className="label-group" key={call.id}>
              <h3><span className="letter">{call.id}</span>{labels[i]}</h3>
              <span><i className="key send" />{t('RTP sends', 'RTP 送出')}</span>
              <span><i className="key loop" />{t('Loop delay', 'ループ遅延')}</span>
            </div>
          ))}
        </div>
        <div className="chart">
          {Array.from({ length: tickCount + 1 }, (_, i) => {
            const time = view.startMs + duration(view) * i / tickCount
            return <div className="tick" key={i} style={{ left: i / tickCount * 100 + '%' }}>
              <span>{(time / 1000).toFixed(zoom ? 1 : 2)} s</span>
            </div>
          })}
          {calls.map(call => (
            <div key={call.id} className="track-group">
              <Tracks call={call} view={view} signal={signal} />
            </div>
          ))}
          <div className="cursor" style={{ left: fraction * 100 + '%' }}>
            <span style={{ transform: 'translateX(-' + (fraction * 100) + '%)' }}>{clock}</span>
          </div>
          <input type="range" className="seek" min={view.startMs} max={view.endMs}
            aria-label={t('Shared time cursor', '共通カーソル')} aria-valuetext={clock}
            value={cursor} onChange={e => seek(Number(e.target.value))}
            onKeyDown={e => {
              if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
                e.preventDefault()
                step(e.key === 'ArrowLeft' ? -20 : 20)
              }
            }} />
        </div>
      </div>
      <div className="readout">
        <div className="stepper">
          <button aria-label={t('Back 20 ms', '20 ms 戻す')} disabled={cursor === view.startMs}
            onClick={() => step(-20)}><ChevronLeft size={16} /></button>
          <span>{clock}</span>
          <button aria-label={t('Forward 20 ms', '20 ms 進める')} disabled={cursor === view.endMs}
            onClick={() => step(20)}><ChevronRight size={16} /></button>
        </div>
        <div className="since">
          <span>{t('Since last send', '前回の送出から')}</span>
          {calls.map(call => {
            const ms = sinceSend(call.packets, cursor)
            return <b key={call.id}>{call.id} <strong>{ms === null ? '—' : ms + ' ms'}</strong></b>
          })}
        </div>
      </div>
      {signal && gap ? (
        <button className="jump" aria-controls="observations" onClick={showEvidence}>
          <i className={'key ' + signal} />
          {signalLabel(t, signal)} · {duration(gap[signal])} ms <ChevronDown size={15} />
        </button>
      ) : <p className="hint"><MoveHorizontal size={15} />{t(
        'Drag the cursor or use the arrow keys. Time starts at zero for each call.',
        'ドラッグまたは矢印キーで移動できます。時刻は各通話の開始からの経過時間です。',
      )}</p>}
    </section>
  )
}

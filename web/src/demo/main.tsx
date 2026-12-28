import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowRight, ArrowUpRight, ChevronDown, ChevronRight, Crosshair, FlaskConical,
  Github, Globe, Info, RotateCcw, ScanLine,
} from 'lucide-react'
import { LOOP_DELAY_MS, MIN_OVERLAP_MS, RTP_GAP_MS } from '../mediaTiming'
import { calls, detail, gap, signalLabel, type Signal, type Translate } from './comparison'
import { Timeline } from './Timeline'
import { clamp, duration, seconds } from './trace'
import './demo.css'

const repo = 'https://github.com/engkimo/voxbench'
const initialCursor = detail.startMs + Math.round(duration(detail) * 0.2)

function Logo() {
  return (
    <svg viewBox="0 0 36 36" width="36" height="36" fill="none" aria-hidden="true">
      <rect width="36" height="36" rx="11" fill="#08776e" />
      <path d="M7 16v4m5-10v16m6-20v24m6-18v12m5-8v4" stroke="white"
        strokeWidth="2.7" strokeLinecap="round" />
    </svg>
  )
}

function Guide({ t }: { t: Translate }) {
  return (
    <div className="guide">
      <h3>{t('Reading the timeline', 'グラフの読み方')}</h3>
      <p><i className="key send" />{t(
        'Each teal line marks a packet leaving the server. Look for a break in the rhythm.',
        '緑の縦線はサーバーからパケットを送出した時点です。間隔が広がる場所を探します。',
      )}</p>
      <p><i className="key loop" />{t(
        'Amber bars show event-loop delays. Wider bars mean a longer wait.',
        'オレンジの帯はイベントループの遅延区間です。横幅が長いほど待ち時間が長くなります。',
      )}</p>
    </div>
  )
}

function Ask({ t, signal, select, expanded, toggle }: {
  t: Translate
  signal: Signal | null
  select: (s: Signal) => void
  expanded: boolean
  toggle: () => void
}) {
  const match = gap
  return (
    <section className="ask" aria-labelledby="ask-title">
      <h2 id="ask-title"><ScanLine size={21} />Ask VoxBench</h2>
      <h3 className="question">{t('Where did outbound RTP sending stall?', 'RTP 送出はいつ止まった？')}</h3>
      {!match ? <p>{t('No matching overlap was found.', '条件を満たす重なりはありません。')}</p>
      : !signal ? <>
        <button className="investigate" onClick={() => select('send')}>
          {t('Investigate', '停止箇所を調べる')} <ArrowRight size={18} />
        </button>
        <span className="local">{t('Runs a local timing check in your browser.', 'ブラウザー内で時刻を照合します。')}</span>
        <Guide t={t} />
      </> : <>
        <div className="answer" role="status">
          {t('Call A stopped sending at ', '通話 A は ')}
          <button onClick={() => select('send')}>{seconds(match.send.startMs)} <Crosshair size={14} /></button>
          {t(' for ', ' から ')}<strong>{duration(match.send)} ms</strong>
          {t('. The gap overlapped an event-loop delay for ', ' 送出が止まり、ループ遅延と ')}
          <strong>{duration(match.overlap)} ms</strong>{t('.', ' 重なりました。')}
        </div>
        <button id="show-evidence" className="evidence-toggle" aria-expanded={expanded} aria-controls="observations"
          onClick={toggle}>
          {t('Observed evidence', '観測された根拠')} <ChevronDown size={17} />
        </button>
        <div id="observations" hidden={!expanded}>
          {(['send', 'loop', 'overlap'] as const).map(key => (
            <button key={key} className="observation" aria-pressed={signal === key} onClick={() => {
              select(key)
              document.getElementById('timing-plot')?.scrollIntoView({ block: 'nearest' })
            }}>
              <i className={'key ' + key} />
              <span>{signalLabel(t, key)}<small>{seconds(match[key].startMs)} – {seconds(match[key].endMs)}</small></span>
              <strong>{duration(match[key])} ms</strong><ChevronRight size={15} />
            </button>
          ))}
        </div>
        {!expanded && <Guide t={t} />}
        <p className="scope">{t(
          'Server timing only. Overlap cannot establish a cause or what the caller heard.',
          '観測範囲はサーバー側のみです。重なりから原因や受話側の聞こえ方は確定できません。',
        )}</p>
      </>}
    </section>
  )
}

function RunSummary({ t }: { t: Translate }) {
  const headings = [
    t('Call', '通話'), t('Packets sent', '送出数'), t('Longest send interval', '最大送出間隔'),
    t('Peak loop delay', '最大ループ遅延'), t('Overlapping gaps', '遅延と重なる空白'),
  ]
  return (
    <section className="summary">
      <div className="summary-head">
        <h2 id="summary-title">{t('Run summary', '通話ごとの集計')}</h2>
        <span>{t('Full duration', '全区間')} · {seconds(calls[0].durationMs)}</span>
      </div>
      <table aria-labelledby="summary-title">
        <thead><tr>{headings.map(label => <th key={label} scope="col">{label}</th>)}</tr></thead>
        <tbody>
          {calls.map((run, i) => (
            <tr key={run.id}>
              <th scope="row"><span className="letter">{run.id}</span>
                {i === 0 ? t('Test call', 'テスト通話') : t('Baseline', '基準通話')}</th>
              <td data-title={headings[1]}>{run.packets.length}</td>
              <td data-title={headings[2]}>{Math.max(...run.send.map(p => p.value))} ms</td>
              <td data-title={headings[3]}>{Math.max(...run.loop.map(p => p.value))} ms</td>
              <td data-title={headings[4]}>{run.overlappingGaps}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <details>
        <summary><Info size={15} />{t('How is overlap measured?', '重なりの判定方法')} <ChevronDown size={15} /></summary>
        <p>{t(
          'For each call, compare the time between two sends with the delay window ending at each loop sample. Count a gap when all three conditions hold.',
          '通話ごとに、連続する送出の間隔と、イベントループの計測時刻から遅延分だけさかのぼった区間を比較します。次の3条件をすべて満たす空白を数えます。',
        )}</p>
        <p>RTP ≥ {RTP_GAP_MS} ms · {t('Loop delay', 'ループ遅延')} ≥ {LOOP_DELAY_MS} ms · {t('Overlap', '重なり')} ≥ {MIN_OVERLAP_MS} ms</p>
        <p>{t('Both signals use the same server clock. RTP alignment uncertainty is ', '同じサーバー時計を使用。RTP の時刻合わせの不確かさは ')}
          ±{calls[0].alignmentMs} ms{t('. No receiver audio was measured.', ' です。受話側の音声は計測していません。')}</p>
      </details>
    </section>
  )
}

function App() {
  const [ja, setJa] = useState(navigator.language.startsWith('ja'))
  const t: Translate = (english, japanese) => ja ? japanese : english
  const [cursor, seek] = useState(initialCursor)
  const [zoom, setZoom] = useState(true)
  const [signal, setSignal] = useState<Signal | null>(null)
  const [expanded, setExpanded] = useState(false)
  const [generation, setGeneration] = useState(0)
  function select(key: Signal) {
    if (!gap) return
    setZoom(true)
    seek(gap[key].startMs)
    setSignal(key)
  }
  function showEvidence() {
    setExpanded(true)
    requestAnimationFrame(() => {
      document.getElementById('show-evidence')?.focus({ preventScroll: true })
      document.getElementById('observations')?.scrollIntoView({ block: 'nearest' })
    })
  }
  function reset() {
    setZoom(true)
    seek(initialCursor)
    setSignal(null)
    setExpanded(false)
    setGeneration(value => value + 1)
  }

  return (
    <div lang={ja ? 'ja' : 'en'}>
      <header>
        <nav className="wrap">
          <div className="brand"><Logo />VoxBench</div>
          <span className="demo-name">{t('Browser demo', 'ブラウザー体験版')}</span>
          <div className="links">
            <button onClick={() => setJa(!ja)}><Globe size={16} />{ja ? 'English' : '日本語'}</button>
            <a href={repo} target="_blank" rel="noreferrer" aria-label="GitHub">
              <Github size={17} /><span>GitHub</span><ArrowUpRight size={14} />
            </a>
          </div>
        </nav>
      </header>
      <main className="wrap">
        <div className="intro">
          <div>
            <div className="title">
              <h1>{t('Call comparison', '通話比較')}</h1>
              <span className="badge"><FlaskConical size={14} />{t('Synthetic data', '合成データ')}</span>
            </div>
            <p>{t(
              'Compare outbound RTP sends and event-loop delays on a shared timeline.',
              '送信側の RTP パケットとイベントループの遅延を共通の時間軸で比較します。',
            )}</p>
          </div>
          <button aria-label={t('Reset', 'リセット')} className="reset" onClick={reset}><RotateCcw size={15} />{t('Reset', 'リセット')}</button>
        </div>
        <div className="workspace">
          <Timeline t={t} showEvidence={showEvidence} cursor={cursor} seek={seek} zoom={zoom} signal={signal}
            toggleZoom={enabled => { setZoom(enabled); if (enabled) seek(clamp(cursor, detail)) }} />
          <Ask t={t} signal={signal} select={select} expanded={expanded} toggle={() => setExpanded(!expanded)} />
        </div>
        <RunSummary key={generation} t={t} />
        <footer>
          <span>{t('Two synthetic calls · No audio, uploads or model API', '合成通話 2 件 · 音声、アップロード、モデル API は不使用')}</span>
          <a href={repo + '#ask-voxbench-demo'} target="_blank" rel="noreferrer">
            {t('Run the full inspector locally', 'フル版をローカルで試す')} <ArrowUpRight size={15} />
          </a>
        </footer>
      </main>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(<App />)

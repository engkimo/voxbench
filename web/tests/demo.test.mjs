import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { summarize } from '../src/mediaTiming.ts'
import { clamp, duration, seconds, sinceSend, timingRun } from '../src/demo/trace.ts'

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8')
const fixture = JSON.parse(read('../src/demo/fixture.json'))
const a = timingRun('A', fixture.stalled)
const b = timingRun('B', fixture.baseline)

test('the in-browser result matches both cited windows from the README demo', () => {
  const { longGaps, overlappingGaps, candidate } = summarize(a)
  assert.equal(longGaps, 1)
  assert.equal(overlappingGaps, 1)
  assert.deepEqual(candidate, {
    send: { startMs: 8100, endMs: 8540 },
    loop: { startMs: 8180, endMs: 8620 },
    overlap: { startMs: 8180, endMs: 8540 },
  })
  assert.equal(seconds(candidate.send.startMs), '8.100 s')
  assert.equal(duration(candidate.overlap), 360)
  assert.equal(a.alignmentMs, 2)
})

test('steady baseline has a 20 ms cadence, no stall and no artificial first interval', () => {
  assert.equal(b.send.length, 645)
  assert.equal(b.durationMs, 13000)
  assert.ok(b.send.every(point => point.value === 20))
  assert.deepEqual(summarize(b), { longGaps: 0, overlappingGaps: 0, candidate: null })
})

test('incomparable clocks or missing evidence cannot produce a match', () => {
  for (const change of [{ sameClock: false }, { send: [] }, { loop: [] }]) {
    assert.equal(summarize({ ...a, ...change }).candidate, null)
  }
})

test('the common interval must reach 20 ms, even for large delays', () => {
  const overlapAt = end => summarize({
    ...a, loop: [{ t_rel_ms: end, value: 50 }],
  }).candidate?.overlap
  assert.equal(overlapAt(8119), undefined)
  assert.deepEqual(overlapAt(8120), { startMs: 8100, endMs: 8120 })
  assert.equal(overlapAt(8590), undefined)
})

test('the shared cursor does not count future sends or fabricate a send at t=0', () => {
  const { packetsMs } = fixture.stalled
  assert.equal(sinceSend(packetsMs, 99), null)
  assert.equal(sinceSend(packetsMs, 8100), 0)
  assert.equal(sinceSend(packetsMs, 8180), 80)
  assert.equal(sinceSend(fixture.baseline.packetsMs, 8180), 0)
  assert.equal(sinceSend(packetsMs, 8539), 439)
  assert.equal(sinceSend(packetsMs, 8540), 0)
  const view = { startMs: 7500, endMs: 9500 }
  assert.deepEqual([0, 8100, 13000].map(t => clamp(t, view)), [7500, 8100, 9500])
})

test('standalone HTML needs no server resources or module loader', () => {
  const html = read('../dist/demo/index.html')
  assert.match(html, /default-src 'none'/)
  // React contains a literal opening script tag inside a JavaScript string.
  const shell = html.replace(/<script>[\s\S]*?<\/script>/i, '')
  assert.notEqual(shell.length, html.length)
  assert.ok(!/<\/?script\b/i.test(shell))
  assert.match(html, /<style>/)
  assert.doesNotMatch(shell, /<(?:script|iframe|img|audio|source|video)\b[^>]+\bsrc\s*=|<link\b[^>]+href="(?!data:)/i)
  assert.doesNotMatch(html, /\/api\/runs|localhost:|127\.0\.0\.1:|do-not-embed-build-env-6872/)
  assert.ok(html.includes('Where did outbound RTP sending stall?'))
  assert.ok(html.includes('観測された根拠'))
})

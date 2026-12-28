# VoxBench implementation status

Last audited on 2026-12-28. This inventory replaces dated pending lists as the entry
point for current implementation status. A review branch candidate is not available
on `main` until its pull request is merged.

## Standalone browser comparison (2026-12-28)

[PR #30](https://github.com/engkimo/voxbench/pull/30) shipped the
[browser demo](https://engkimo.github.io/voxbench/). The
[single-file viewer](browser-demo.md) embeds two synthetic
traces from the outbound RTP seeder. It shares the inspector's interval and
overlap rules. It supports one preset question, a shared cursor, inspection
of both signal windows and an English/Japanese switch. It does not load live
runs, contact the control plane or run a model.

Local browser checks exercised the 8.100 s focus, 360 ms overlap, navigation
between signals and plot, and keyboard controls. The Pages job publishes
the tested HTML after both CI jobs succeed on pushes to the upstream main
branch. First-time visitor feedback is pending.

## In-memory RTP comparison launcher (2026-12-28)

Based on `b6c7c51`. After development setup, `./scripts/dev-demo --rtp` seeds
two synthetic runs in memory and opens their comparison. The default command
still uses the Postgres arrival-stall demo. In a fresh dev-only Python environment
the opt-in comparison displayed synthetic provenance, focused at 8.100 s and
reported 360 ms of server-side overlap. The browser acknowledged the command.
No Docker daemon or provider was used in this comparison.

## Baseline and status vocabulary

The audit covers `f9bb447` (Ask VoxBench RTP timing guidance in [PR #27](https://github.com/engkimo/voxbench/pull/27))
and Cascade C1–C3A in [PR #25](https://github.com/engkimo/voxbench/pull/25).
Use `git rev-parse HEAD` and `git status --short` to identify the checkout.

| Status | Meaning |
| --- | --- |
| Committed | Implementation exists in the audited Git baseline |
| Review branch candidate | Implementation is committed and published for review, but is absent from `main` until merge |
| Local candidate | Implementation exists only in a local working tree, with verification recorded below |
| Planned | Design exists; runnable implementation is absent |
| Deployment validation pending | A code boundary exists, but the named deployment behavior has not been established by this audit |

Product decisions belong in `MEMORY.md`; architecture belongs in `DESIGN.md` and
feature designs. Dated progress entries and Serena implementation memories retain
their historical meaning. Never use an old percentage or pending list as a
current readiness assessment.

The framework-independent realtime/cascade plan is tracked by
[parent issue #15](https://github.com/engkimo/voxbench/issues/15) and the
[issue dependency plan](cascade-issue-plan.md). PR #25 delivers C1, C2 and C3A. The remaining cascade tasks are tracked separately. The UI/SSE
stabilization issue #16 is separate from cascade contract issue #17.

## Current inventory

| Area | Status | Evidence and remaining boundary |
| --- | --- | --- |
| Config/manifest schemas, overlays, resolved hashes, static validation | Committed | `schemas.py`, `registry/`; v1 integrated realtime contract |
| V2 realtime/cascade config and versioned capabilities | Committed | `schemas_v2.py`, `registry/v2.py`, `registry/config_views.py`, `test_registry_v2.py`; role/format/ID/authority checks, manifest pins, same-mode overlays; [contract guide](cascade-config-v2.md) |
| Framework-independent service event observation | Committed | `observability/service_events.py`, observer/HTTP batch extension and `test_service_observations.py`; v1/v2, persistence, causal aliases, privacy, idempotency/conflicts, bounded queues/run events; [HTTP contract](cascade-observation-api.md) |
| Cascade causal grouping and latency analysis | Committed | `observability/cascade_analysis.py`, safe run component projections and `test_cascade_analysis.py`; explicit parent chains, endpoint evidence, critical path, clock/missing states and opt-in SLOs; [analysis contract](cascade-analysis.md) |
| Harness WAV taps and OTel spans | Committed | `engine_harness/`; the default `run_once` generates nominal artifacts, not a real provider conversation |
| Signal invariants and synthetic full-reference scoring | Committed | `verification/`, `synthetic_caller/`; optional ViSQOL CLI, explicit blocked/unavailable states, aggregation/regression/calibration |
| Common timeline and deterministic incidents | Committed | `run_api.py`, `tests/test_timeline_stage_diagnostics.py`; five primitives, clock uncertainty, explicit observation boundaries |
| Stage playback, waveform, two-run comparison, deep links | Committed | `web/src/App.tsx`, `web/src/types.ts` |
| Observed-run library integration | Committed | `observability/observer.py`; framework-independent Python/HTTP path, existing applications keep pipeline ownership |
| Pipecat helper and other-framework adapters | Helper committed; dedicated adapters planned | `engine_harness/pipecat_adapter.py` only wraps pipeline construction; Pipecat is not a required package, other middleware uses application instrumentation today |
| RTP fixed-header tap and capture-health accounting | Committed | `RtpPacketTapAdapter`, observer and timeline tests; owner must supply actual drop counters |
| Synthetic outbound RTP comparison | Committed | `./scripts/dev-demo --rtp` runs locally in memory after development setup. The synthetic labels and the control run are explicit. |
| Caller VAD, local playback, barge-in and queue-discard evidence | Committed | `telephony/audiosocket.py`; local write/disposal is not remote audible playout |
| Asterisk AudioSocket and Gemini/OpenAI realtime adapters | Committed | `telephony/`, `realtime_providers/`; production timing/auth/TLS remain deployment work |
| Automatic per-call AMI RTCP collection and matched-condition tags | Committed | `ff65ada` / PR #8; aggregate evidence, one active local test call for safe attribution |
| Matched AudioSocket real-call comparison | Committed | PR #12; validates condition tags, configuration, duration, barge-in contrast and RTCP coverage. Desktop and mobile browser checks used synthetic observation fixtures. Two live provider calls remain unverified. |
| Cross-session resource trend detector | Committed | `/runs/cross-session-trends`, `tests/test_cross_session_trends.py`; three or more ended runs on the same environment/server |
| Postgres run persistence and leased/fenced async worker | Committed | repository, job queue, worker, migrations; multi-process deployment soak remains pending |
| MinIO sink and bounded authenticated remote playback | Committed | storage/audio-session boundaries; remote audio cookie is not product-wide operator authentication |
| Typed UI-command resolver and Web dispatcher | Committed | PR #27; selected-run incident, evidence, panel, and time-window guidance with client idempotence |
| Deterministic diagnostic sessions, finite SSE replay and result acknowledgement | Committed | PR #27; process-local store, question-specific outbound timing guidance and incident/event fallback, no external model |
| Session/event/result persistence, model orchestration, diagnostic jobs/cancel, guided sequence | Planned | `diagnostic-agent-design.md`; not completed by the local SSE slice |
| Product-wide OIDC authentication, authorization, audit/retention | Planned | `diagnostic-agent-design.md`; required before production diagnostic integration |
| Cascade recording maps, inspector, test projects, adapters and runtime | Planned | `cascade-design.md`; v2 audio chunks and execution remain unsupported. Next goal: matched direct/Pipecat fake Cascade projects for tuning and evaluation |
| Raw PCAP import, log/source snapshot connectors, second engine, scale profile | Planned | Designs/roadmap; not established by the RTP tap or second realtime provider |

## Caller interruption guidance (2026-12-28)

On top of `b6c7c51`, explicit Japanese and English caller interruption requests
select the first unambiguous control, queue clear and completion for one alias
and source on the run clock. The inspector targets the control event inside the
incident. With missing or inconsistent evidence it clears the selection and
opens the conversation lane with an unknown result. A provider interrupt
request is evidence of a request. Speech-triggered controls with explicitly
zero written and discarded audio are skipped. Remote playout remains unobserved.

Synthetic regression tests and browser checks reproduced the PCM distraction,
then verified three citations, cursor 11.468 s, 34 locally discarded frames
(680 ms) and browser acknowledgement. Live calls have not been repeated with
this change.

## Ask VoxBench on main

Verified endpoints:

```text
POST /runs/{run_id}/ui-commands/resolve
POST /runs/{run_id}/diagnostic-sessions
GET  /diagnostic-sessions/{session_id}
GET  /diagnostic-sessions/{session_id}/events
POST /diagnostic-sessions/{session_id}/ui-command-results
```

The local planner recognizes outbound RTP timing and audio-dropout requests.
It cites both timing series for an overlap on the same clock and sends a scoped
command to zoom and position the shared cursor. Caller interruption requests
use the event sequence described above. Other requests use the
incident/event fallback. The stream replays already-created events and accepts
ordinal resume parameters. Sessions and command acknowledgements live in
process memory. Durable jobs, automatic Web reconnection, model orchestration
and production authorization remain planned.

The combined source tree passed 460 Python tests, with five opt-in Postgres
cases skipped, and passed Ruff and the Web production build.

## C1 config/capability review branch verification (2026-09-18)

Scope: [#17](https://github.com/engkimo/voxbench/issues/17), committed in `eefae1a`
in [PR #25](https://github.com/engkimo/voxbench/pull/25).
The issue remains open.
[cascade-config-v2.md](cascade-config-v2.md) records the implemented contract.

Required new files:

- `src/voxbench/schemas_v2.py`
- `src/voxbench/registry/v2.py`
- `src/voxbench/registry/config_views.py`
- `tests/test_registry_v2.py`
- `tests/fixtures/configs/v1-baseline.resolved.json`
- `tests/fixtures/configs/v1-overlay.resolved.json`
- `schemas/config.v2.schema.json`, `schemas/manifest.v2.schema.json`
- The two config and eight manifest JSON documents under `examples/v2/`
- `docs/cascade-config-v2.md` and the current status/decision references

Required existing-source changes: `registry/service.py`, `schemas_export.py`,
`engine_harness/plan.py`, `engine_harness/harness.py`,
`synthetic_caller/offline.py`, `verification/core.py`, and only the v2 rejection
guard/import in `control_plane/run_api.py`. That API file also contains the
independent pre-existing UI/SSE candidate; publishing its entire working-tree
diff would combine scopes.

| Check | Final result | Scope |
| --- | --- | --- |
| Current-tree Ruff and full Python suite | Passed; 408 passed / 4 skipped | Includes the independent UI/SSE candidate and 78 C1 acceptance cases |
| Isolated `git archive ef7deec` plus C1 only | Ruff passed; 401 passed / 4 skipped | Excludes untracked UI/SSE modules/tests and all personal files; only C1 API guard was applied to the committed API source |
| V1 contract files | Byte-identical to HEAD | `schemas.py`, `config.schema.json`, `manifest.schema.json`; frozen baseline/overlay JSON and hashes pass |
| CLI examples | Realtime and cascade passed | Static resolution without middleware or provider calls; four/seven manifest pins respectively |
| Documentation links and diff whitespace | Passed | Current design/status/contract documents |

Both checkouts use Python 3.14.3 and existing installed dependencies; this is
source-completeness verification, not a fresh dependency install or published
CI. Four opt-in Postgres tests are skipped and one Starlette/httpx deprecation
warning remains. Stored-v1 roundtrip uses the SQLAlchemy repository with SQLite.
No browser or real provider call is needed for C1 and none was run. Web sources
are unchanged by this slice; their earlier build belongs to the UI/SSE audit.

At C1 completion, v2 supported static config resolution only. C2 now permits
observation-only run creation and safe typed service-event ingest. Legacy harness,
synthetic generation, audio verification and execution APIs still fail before
output. C3A now derives causal timing; recording mapping, UI, framework/provider
test projects/adapters and execution remain separate future slices. Validation does not establish live
provider/model readiness or complete observation coverage.

## C2 service-observation review branch verification (2026-09-27)

Scope: [#18](https://github.com/engkimo/voxbench/issues/18), committed in `eefae1a`
in [PR #25](https://github.com/engkimo/voxbench/pull/25).
The issue remains open.
[cascade-observation-api.md](cascade-observation-api.md) is the normative HTTP,
privacy, identity and retry guide.

Required new files:

- `src/voxbench/observability/service_events.py`
- `tests/test_service_observations.py` (25 focused acceptance cases)
- `schemas/service-event.v1.schema.json`
- `docs/cascade-observation-api.md`

Required existing-source changes: `observability/observer.py` and `__init__.py`,
`schemas_export.py`, C2 endpoint/normalization changes in
`control_plane/run_api.py`, and the changed observation expectation in
`test_registry_v2.py`. The API file also contains the independent UI/SSE
candidate; the isolated verification applies only C1/C2 diff hunks to HEAD.

| Check | Final result | Scope |
| --- | --- | --- |
| Current-tree Ruff and full Python suite | Passed; 433 passed / 4 skipped | Includes UI/SSE, C1 and 25 C2 focused tests |
| Isolated `git archive ef7deec` plus C1+C2 | Ruff passed; 426 passed / 4 skipped | UI/SSE modules/tests and personal files excluded; imports resolve from isolated source |
| Plain HTTP and Python observer | Passed | Multi-turn/multi-segment cascade, v1/v2 realtime, no framework SDK |
| Persistence/reconstruction | Passed with SQLAlchemy SQLite | Safe event fields and derived missing-parent coverage survive repository reload |
| Privacy/identity/retry limits | Passed | Extra content/raw/cross-run fields fail; exact retry succeeds; conflict 409; collectors namespaced; combined batch/queue/run bounds |
| Service-event JSON Schema | Generated and validated | Standalone draft 2020-12 artifact matches exported model |

Both runs use Python 3.14.3 and existing installed dependencies; this remains
source-completeness verification rather than a fresh dependency install or
published CI. Four opt-in Postgres tests are skipped and the existing
Starlette/httpx deprecation warning remains. No provider call, browser run or
actual Pipecat/other-framework integration was performed. C2 normalizes observed
metadata; C3A now derives service latency, while audio segment mapping, remote
playout and provider readiness remain unestablished.

## C3A causal-analysis review branch verification (2026-09-27)

Scope: [#19](https://github.com/engkimo/voxbench/issues/19), committed in `eefae1a`
in [PR #25](https://github.com/engkimo/voxbench/pull/25).
The issue remains open.
[cascade-analysis.md](cascade-analysis.md) records the measurement, clock,
critical-path, coverage and SLO contract.

Required new files:

- `src/voxbench/observability/cascade_analysis.py`
- `tests/test_cascade_analysis.py` (10 focused acceptance cases)
- `docs/cascade-analysis.md`

Required existing-source changes: two additional closed service boundaries and
`output_kind` validation in `observability/service_events.py`; C3 projections,
intervals and SLO incidents in `control_plane/run_api.py`; safe component
projection in `registry/config_views.py`; v2-only explicit latency SLO contracts
in `schemas_v2.py`; generated v2/service-event schemas; and an opt-in real
Postgres restart case in `test_postgres_integration.py`.

| Check | Final result | Scope |
| --- | --- | --- |
| Publication-tree Ruff and full Python suite | Passed; 444 passed / 5 skipped | `ae575b6` plus C1–C3; includes the committed click/pop coverage and 10 C3 focused tests |
| Isolated `git archive ef7deec` plus C1–C3 | Ruff passed; 436 passed / 5 skipped | UI/SSE modules/tests and personal files excluded; imports resolve from isolated source |
| Multi-segment critical path | Passed | End-to-end local write wait uses linked first segment; overlapping lifecycle durations are not added |
| Answer/tool/retry/epoch grouping | Passed | First output differs from first spoken answer; continuations are separate operations; old playback is not reused |
| Missing/clock evidence | Passed | Missing boundary is unobserved; unmatched parent stays explicit; cross-domain/negative time is indeterminate |
| Persistence/reconstruction | Passed with SQLAlchemy SQLite | Safe components, grouping, measurements and evidence refs reproduce after repository reload |
| Explicit latency SLO | Passed | Incident exists only for an observed applicable configured threshold; no default quality/latency inference |
| Real Postgres restart | Test added; skipped locally | Requires `VOXBENCH_TEST_POSTGRES_URL`; local run did not claim a Postgres deployment result |

Both runs use Python 3.12.3 and existing installed dependencies. Five opt-in
Postgres tests are skipped and the existing Starlette/httpx warning remains.
No provider call, browser run, Pipecat runtime or other framework was exercised.
The next user-designated goal is to build matched deterministic Cascade test
projects with and without Pipecat, feed both through this common contract, and
use VoxBench to compare, tune and evaluate them.

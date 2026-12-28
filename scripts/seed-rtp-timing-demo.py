"""Seed the synthetic outbound-RTP comparison from the Ask VoxBench video."""

from __future__ import annotations

import argparse
import json
from datetime import datetime, timedelta
from pathlib import Path
from typing import TYPE_CHECKING
from urllib.parse import urlencode
from urllib.request import urlopen

if TYPE_CHECKING:
    from voxbench.observability import HttpObservationTransport

ALIGNMENT_MS = 2
MANIFESTS = (
    "engine/asterisk.json",
    "provider/openai-realtime.json",
    "processor/resampler.json",
    "processor/agc.json",
    "processor/limiter.json",
    "processor/serializer.json",
)


def packet_times_ms(*, stalled: bool) -> list[int]:
    return [
        offset for offset in range(100, 13_001, 20)
        if not (stalled and 8_100 < offset < 8_540)
    ]


def loop_samples_ms(*, stalled: bool) -> list[tuple[int, int]]:
    samples = [
        (offset, (4, 5, 7, 6)[index % 4])
        for index, offset in enumerate(range(150, 13_000, 250))
    ]
    if stalled:
        samples.append((8_620, 440))
    return samples


def browser_trace(*, stalled: bool) -> dict:
    return {
        "packetsMs": packet_times_ms(stalled=stalled),
        "loopLag": [
            {"t_rel_ms": offset, "value": lag}
            for offset, lag in sorted(loop_samples_ms(stalled=stalled))
        ],
        "alignmentMs": ALIGNMENT_MS,
    }


def load_json(path: Path) -> dict:
    return json.loads(path.read_text(encoding="utf-8"))


def seed_run(
    transport: HttpObservationTransport, examples: Path, *, stalled: bool
) -> str:
    from voxbench.observability import RtpPacket, VoxBenchObserver

    config = load_json(examples / "configs/live-demo-openai-realtime.json")
    scenario = "outbound-stall" if stalled else "steady-baseline"
    run_id = transport.start_run({
        "config_name": config["meta"]["name"],
        "configs": [config],
        "manifests": [load_json(examples / "manifests" / path) for path in MANIFESTS],
        "call_id": f"synthetic-{scenario}",
        "environment": {
            "environment_profile": "demo",
            "server_alias": "synthetic-rtp-timing",
            "started_from": "rtp-timing-fixture",
            "tags": ["synthetic", scenario],
        },
    })["run_id"]
    with urlopen(f"{transport.base_url}/runs/{run_id}/timeline", timeout=5) as response:
        start = datetime.fromisoformat(json.load(response)["t0"])

    observer = VoxBenchObserver(run_id, transport)
    for sequence, offset in enumerate(packet_times_ms(stalled=stalled), start=1):
        observer.observe_rtp_packet(RtpPacket(
            stream_alias="handset",
            direction="sent",
            sequence_number=sequence,
            rtp_timestamp=offset * 8,
            payload_type=0,
            clock_rate_hz=8_000,
            alignment_uncertainty_ms=ALIGNMENT_MS,
            ts=start + timedelta(milliseconds=offset),
        ))
    for offset, lag in loop_samples_ms(stalled=stalled):
        observer.observe_metric("loop_lag", lag, ts=start + timedelta(milliseconds=offset))
    observer.flush()
    transport.complete_run(run_id)
    return run_id


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--api", default="http://127.0.0.1:8001", help="Control Plane URL")
    parser.add_argument("--web", default="http://127.0.0.1:5173", help="Web UI URL")
    parser.add_argument("--examples", type=Path, default=Path("examples"), help="Example files")
    parser.add_argument(
        "--export-browser-fixture",
        type=Path,
        metavar="PATH",
        help="Write only synthetic timing samples to JSON without contacting the API.",
    )
    args = parser.parse_args()
    if args.export_browser_fixture is not None:
        traces = {"stalled": browser_trace(stalled=True), "baseline": browser_trace(stalled=False)}
        args.export_browser_fixture.write_text(
            json.dumps(traces, separators=(",", ":")) + "\n", encoding="utf-8"
        )
        return

    from voxbench.observability import HttpObservationTransport

    transport = HttpObservationTransport(args.api)
    primary = seed_run(transport, args.examples, stalled=True)
    baseline = seed_run(transport, args.examples, stalled=False)
    query = urlencode({"run_id": primary, "compare_run_id": baseline})
    print(f"{args.web.rstrip('/')}/?{query}")


if __name__ == "__main__":
    main()

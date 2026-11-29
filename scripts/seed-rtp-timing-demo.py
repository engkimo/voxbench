"""Seed the synthetic outbound-RTP comparison from the Ask VoxBench video."""

import argparse
import json
from datetime import datetime, timedelta
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import urlopen

from voxbench.observability import HttpObservationTransport, RtpPacket, VoxBenchObserver

MANIFESTS = (
    "engine/asterisk.json",
    "provider/openai-realtime.json",
    "processor/resampler.json",
    "processor/agc.json",
    "processor/limiter.json",
    "processor/serializer.json",
)


def load_json(path: Path) -> dict:
    return json.loads(path.read_text(encoding="utf-8"))


def seed_run(
    transport: HttpObservationTransport, examples: Path, *, stalled: bool
) -> str:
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
    packet_times = [
        offset for offset in range(100, 13_001, 20)
        if not (stalled and 8_100 < offset < 8_540)
    ]
    for sequence, offset in enumerate(packet_times, start=1):
        observer.observe_rtp_packet(RtpPacket(
            stream_alias="handset",
            direction="sent",
            sequence_number=sequence,
            rtp_timestamp=offset * 8,
            payload_type=0,
            clock_rate_hz=8_000,
            alignment_uncertainty_ms=2,
            ts=start + timedelta(milliseconds=offset),
        ))
    for index, offset in enumerate(range(150, 13_000, 250)):
        observer.observe_metric(
            "loop_lag", (4, 5, 7, 6)[index % 4], ts=start + timedelta(milliseconds=offset)
        )
    if stalled:
        observer.observe_metric("loop_lag", 440, ts=start + timedelta(milliseconds=8_620))
    observer.flush()
    transport.complete_run(run_id)
    return run_id


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--api", default="http://127.0.0.1:8001", help="Control Plane URL")
    parser.add_argument("--web", default="http://127.0.0.1:5173", help="Web UI URL")
    parser.add_argument("--examples", type=Path, default=Path("examples"), help="Example files")
    args = parser.parse_args()
    transport = HttpObservationTransport(args.api)
    primary = seed_run(transport, args.examples, stalled=True)
    baseline = seed_run(transport, args.examples, stalled=False)
    query = urlencode({"run_id": primary, "compare_run_id": baseline})
    print(f"{args.web.rstrip('/')}/?{query}")


if __name__ == "__main__":
    main()

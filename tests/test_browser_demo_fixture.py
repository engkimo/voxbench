"""Keep the public browser timing data in sync with the local RTP seeder."""

import json
import subprocess
import sys
from itertools import pairwise
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
FIXTURE = ROOT / "web/src/demo/fixture.json"


def test_browser_fixture_regenerates_without_packages_or_api(tmp_path: Path) -> None:
    output = tmp_path / "comparison.json"
    subprocess.run(
        [
            sys.executable,
            "-I",
            "-S",
            str(ROOT / "scripts/seed-rtp-timing-demo.py"),
            "--export-browser-fixture",
            str(output),
            "--api",
            "disabled",
        ],
        cwd=tmp_path,
        check=True,
    )
    assert output.read_bytes() == FIXTURE.read_bytes()


def test_browser_fixture_only_contains_relative_timing_samples() -> None:
    data = json.loads(FIXTURE.read_text(encoding="utf-8"))
    assert set(data) == {"stalled", "baseline"}
    for trace in data.values():
        assert set(trace) == {"packetsMs", "loopLag", "alignmentMs"}
        assert trace["alignmentMs"] == 2
        assert all(type(t) is int and 100 <= t <= 13_000 for t in trace["packetsMs"])
        times = []
        for sample in trace["loopLag"]:
            assert set(sample) == {"t_rel_ms", "value"}
            assert type(sample["t_rel_ms"]) is int and 150 <= sample["t_rel_ms"] <= 13_000
            assert sample["value"] in {4, 5, 6, 7, 440}
            times.append(sample["t_rel_ms"])
        assert times == sorted(set(times))


def test_browser_fixture_reproduces_the_video_overlap() -> None:
    data = json.loads(FIXTURE.read_text(encoding="utf-8"))
    steady, stalled = data["baseline"], data["stalled"]
    assert steady["packetsMs"] == list(range(100, 13_001, 20))
    assert stalled["packetsMs"] == [t for t in steady["packetsMs"] if not 8100 < t < 8540]
    assert [point["t_rel_ms"] for point in steady["loopLag"]] == list(range(150, 13_000, 250))
    assert all(point["value"] < 50 for point in steady["loopLag"])
    delay = {"t_rel_ms": 8620, "value": 440}
    assert stalled["loopLag"] == sorted(
        [*steady["loopLag"], delay], key=lambda point: point["t_rel_ms"]
    )
    gaps = [(a, b) for a, b in pairwise(stalled["packetsMs"]) if b - a >= 100]
    assert gaps == [(8100, 8540)]
    start, end = gaps[0]
    lag_end = delay["t_rel_ms"]
    assert min(end, lag_end) - max(start, lag_end - delay["value"]) == 360

# Compare two synthetic calls in a browser

The standalone viewer is a short exercise in reading outbound RTP timing.
A visitor needs only the built `index.html` and a browser with JavaScript
enabled. The same file can be served at a nested URL or opened locally.
It embeds the synthetic timing samples, styles, scripts and license notices.
No application server, sign-in, microphone, model key or customer data is used.

## Try it

[Open the interactive demo](https://engkimo.github.io/voxbench/) in English or Japanese.

1. Compare the teal sends in A with the steady cadence in B. Toggle **Full call**
   and **Close-up** to see the 13-second trace or the interval around the gap.
2. Choose **Investigate** for the preset question *Where did outbound RTP sending
   stall?* Both rows share a time cursor relative to each call's start.
3. Open **Observed evidence**. Choose **RTP send interval**, **Event-loop delay**
   and **Overlap** in turn. Each selection highlights that span. On a small
   screen, the value below the plot takes you back to the evidence list.
4. Drag the cursor, or focus it and step with the left and right arrows.
   Compare the time since the last packet in each call while A pauses.
   **Reset** returns to the initial view. The language switch preserves position.

The browser uses a fixed pair of traces and one local rule. To explore other
runs and questions, follow the [full inspector instructions](../README.md#ask-voxbench-demo).

## Build or host the file

From the repository root, with Node.js 22 and npm installed, run

```bash
npm --prefix web ci
npm --prefix web run build:demo
```

Open `web/dist/demo/index.html` or serve just that file from a static directory.
For example, to preview it locally with Python, run

```bash
python -m http.server 4186 --bind 127.0.0.1 --directory web/dist/demo
```

Visit [the local preview](http://127.0.0.1:4186/). The regular Web build
replaces `web/dist`, so build the standalone file last when building both.
The standalone build does not deploy anything. On pushes to
`engkimo/voxbench` main, CI stages only the tested demo HTML for GitHub
Pages. The deploy job waits for both the Python and Web checks to pass.
The two GitHub links open only when selected.

## Verify the result

The send interval runs from 8.100 to 8.540 s. The 440 ms event-loop delay
sample ends at 8.620 s, so its window starts at 8.180 s. The intersection is
8.180 to 8.540 s, or 360 ms. At 8.180 s the elapsed time since the last send
is 80 ms in A and 0 ms in B. B has no qualifying gap.

Both signals use the same synthetic server clock within each call. The RTP
alignment uncertainty is ±2 ms. Timing overlap alone cannot establish causation,
packet loss or what the caller heard. The diagram marks each send and shows
the measured delay windows. Very short samples have a minimum display width.

The example contains relative packet times, loop delay samples and alignment
uncertainty only. To regenerate it after editing the [seeder](../scripts/seed-rtp-timing-demo.py),
run the following from the repository root with Python 3.12+ and the project
development dependencies installed for pytest.

```bash
python scripts/seed-rtp-timing-demo.py --export-browser-fixture web/src/demo/fixture.json
python -m pytest tests/test_browser_demo_fixture.py
npm --prefix web run build:demo
node --experimental-strip-types --test web/tests/demo.test.mjs
```

The Python tests check that the fixture exactly matches the seeder. The Node
tests exercise the shared timing rule, missing evidence, cursor values and
the built HTML. A manual browser check should cover both languages, a narrow
viewport, keyboard stepping, evidence navigation and reset.

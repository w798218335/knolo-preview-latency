# The second preview

A local editor finished its first suggestion in 3.13 seconds. The next one took another 29.11 seconds. Did the model spend that long on the second edit?

[Explore the timeline](https://mujian-story-lab.seshiccse023.chatgpt.site/timing/interval/) · [Download the standalone HTML](https://raw.githubusercontent.com/w798218335/knolo-preview-latency/main/docs/index.html) · [Read the measurements](docs/method.md) · [中文说明](docs/zh.md)

![Calls 3 and 22 belong to the same edit. The 18 calls between them account for 26.08 seconds.](docs/interval.svg)

Requests 3 and 22 did **2,824.43 ms** of work on the second edit. Other requests occupied **26,082.50 ms**. Gaps and the final local review account for **201.60 ms**. The sum matches the difference between [the two ready times](traces/harbor-lead.csv#L3-L23) exactly.

## Hand a slow run to a teammate

Use Node.js 22.14+ and npm from the repository root. Pick a **new folder outside the checkout**. Read it back on a separate checkout or on the same computer. The reader needs only the folder and this tool. It never needs the original CSV.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run trace -- make traces/harbor-lead.csv ../slow-run
npm run trace -- read ../slow-run
```

Open `summary.md` to see which two consecutive previews were farthest apart. The reader verifies the recorded search and citation, repeats the full MCP read, and reconstructs the report. For an independent identity check, pass the image digest from the producer as the final argument to `read`. [Input rules and an example handoff](docs/handoff.md).

## Follow the evidence

This Apache-2.0 Knolo pack contains six serial runs from an interactive story editor. The scripts mount the V5 image over MCP and calculate each interval from the bytes retrieved with `knolo_get`. A search excerpt alone cuts through row 33 of the Harbor lead trace.

Open [docs/index.html](docs/index.html) locally to inspect the 216 calls. Import your own [seven-column CSV](docs/method.md#use-your-own-measurements) to investigate a different serial queue. The page works offline.

After the installation above, replay the public pack locally. No model, account or external inference service is required.

```sh
npm run replay
npm run explain -- harbor lead 02
```

The [replay script](scripts/replay.mjs) verifies all six shipped receipts, compares CLI citations, runs fresh MCP searches in a temporary home and recomputes all 108 decisions. For a single query, run these commands after installation.

```sh
node node_modules/@knolo/cli/bin/knolo.mjs receipt verify evidence/harbor-lead/query.receipt.json --pack pack/skills.v5
node node_modules/@knolo/cli/bin/knolo.mjs receipt cite evidence/harbor-lead/query.receipt.json --pack pack/skills.v5
```

**Query** `harbor lead schedule` · [Portable receipt](evidence/harbor-lead/query.receipt.json) · [CLI verify output](evidence/harbor-lead/verify.json) · [CLI cite output](evidence/harbor-lead/cite.json) · [Derived intervals](evidence/harbor-lead/analysis.json)

```text
byteSha256  d2233f7430cff52bca3c2955bc621dadbd6f363d032b17f1501034d62eb486f0
stateRoot   sha256-ba3083cffc469235f3a0c60998e988fa2e0c95a61a068657f2649e9c0c75d618
```

The receipt checks the recorded search and authorization against the pinned image. The full read and the arithmetic are checked separately. The measurement process, edit quality and performance on another machine remain outside that guarantee.

Code, tables and documents are distributed under [Apache-2.0](LICENSE). Codex assisted with implementation, analysis and writing. The pack contains timing observations and decision labels. It omits the prompts, story text, answer strings and model weights.

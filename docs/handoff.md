# Which two previews kept the reader waiting longest?

A queue can finish many reviews while the screen stays still. The local trace command measures the time between **consecutive visible results**. It keeps decisions marked `hold` inside that interval. It reports startup separately and stops the interval at the last preview. If the run has fewer than two previews, there is no gap to measure. Ties go to the first interval.

## Prepare one run

Install the pinned dependencies using the [README](../README.md). Export the [seven required columns](method.md#use-your-own-measurements) for one serial worker. Choose a fresh output name in an existing directory outside the repository.

```sh
npm run trace -- make traces/harbor-lead.csv ../slow-run
```

The parser accepts a regular CSV file of up to 256 KiB with 1 to 1,000 complete pairs. It rejects extra columns. The writer replaces item identifiers with sequential numbers in order of first appearance. It writes elapsed times to two decimal places. The ID mapping stays in memory. Inspect the actual `calls.csv` before sharing. Precise timing and decision labels remain in the folder.

The command builds a one-object image in a temporary publisher home. A separate reader mounts the image, exports a query receipt and reconstructs the CSV. The command creates the output folder after those steps succeed. It leaves the published six-run image and its evidence untouched.

## Check the handoff

Give your teammate the generated folder. Send the printed image SHA-256 by an independent route if you need them to check which image you meant. In this example, replace the quoted argument with the 64 hex characters printed by `make`.

```sh
npm run trace -- read ../slow-run "IMAGE_SHA256"
```

With no final argument, the reader relies on the pin inside the folder. A self-contained check cannot identify who supplied the whole folder. Neither form verifies how the measurements were recorded.

The reader uses the same read-only policy as the published example. It checks `query.receipt.json` against the image and compares the CLI outputs with `verify.json` and `cite.json`. It repeats the search and compares the authorized result ranges. Then it reads the full object through MCP. It recomputes both `analysis.json` and `summary.md` from those bytes.

## Follow one interval by hand

The [Harbor lead input](../traces/harbor-lead.csv#L3-L23) produced the following result. The normalized item numbers are 1 and 2. The local query returned bytes [0, 1600). The second MCP read supplied bytes [1600, 1685), completing the table.

| Observation | Milliseconds |
| --- | ---: |
| Preview for item 1 | 3,125.88 |
| Preview for item 2 | 32,234.41 |
| Difference | 29,108.53 |
| Calls 3 and 22, inside that interval | 2,824.43 |
| Calls 4 through 21 | 26,082.50 |
| Time outside calls, including final review | 201.60 |

The last three rows sum to 29,108.53 ms. Inspect the interval in the [standalone explorer](index.html) by importing the new `calls.csv`, choosing item 2 and selecting **Since last preview**. To print the same breakdown from the terminal, run the following command.

```sh
npm run explain -- csv ../slow-run/calls.csv 2 preview
```

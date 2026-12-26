# How a suggestion becomes ready

[The editor](https://mujian-story-lab.seshiccse023.chatgpt.site/) checks a proposed edit against two differently ordered lists of choices. A serial worker makes two calls per editing request. Only after the second reply can a local check return a preview or hold the edit for review.

The [original timing view](https://mujian-story-lab.seshiccse023.chatgpt.site/timing/) shows the schedules. This pack asks a different question. **Which calls occupied a particular interval between decisions?**

## What was recorded

The collector used a monotonic clock in the application. Its zero was the start of the queue after model startup. Each time in a [source document](../source/) is an elapsed endpoint in milliseconds, rounded to two decimal places.

| Field | Observation |
|---|---|
| `sent_ms` | The collector began preparing this call. |
| `arrived_ms` | The local HTTP response had been read and parsed. |
| `ready_ms` | The local pair check had returned, before the UI drew the result. |
| `decision` | `preview` made a suggestion available. `hold` required review. |

The model was Spark-X2.6-1.7B Q8_0 on an Apple M5 using Metal. Temperature was 0, seed 17, context window 4,096 and the request output cap 96 tokens. Each cell below comes from one separate run. There were 20 Harbor items and 16 Jade items. Two calls per item across three schedules give (20 + 16) × 2 × 3 = 216 calls.

| Source table | First decision (ms) | Second decision (ms) | Second preview (ms) | Final decision (ms) |
|---|---:|---:|---:|---:|
| [Harbor · lead](../traces/harbor-lead.csv) | 3125.88 | 32234.41 | 32234.41 | 64932.97 |
| [Harbor · paired](../traces/harbor-paired.csv) | 3394.71 | 6233.68 | 6233.68 | 58857.82 |
| [Harbor · batch](../traces/harbor-batch.csv) | 37032.94 | 38520.61 | 38520.61 | 69795.33 |
| [Jade · lead](../traces/jade-lead.csv) | 4232.29 | 25367.02 | 26572.90 | 51663.60 |
| [Jade · paired](../traces/jade-paired.csv) | 2476.21 | 4796.41 | 7811.43 | 38359.45 |
| [Jade · batch](../traces/jade-batch.csv) | 20946.97 | 22255.50 | 24121.65 | 41873.79 |

**Lead** finishes the first pair before batching the remaining items. **Paired** keeps every pair together. **Batch** finishes all first passes before any second pass.

In Jade the second decision was a hold in every run. Using decision two as a proxy for preview two would put the second paired preview 7,811.43 − 4,796.41 = 3,015.02 ms too early. Readiness also says nothing about whether a preview selected the right target.

## Reconstruct an interval

In [Harbor lead](../traces/harbor-lead.csv), decision 01 arrived at 3,125.88 ms and decision 02 at 32,234.41 ms. Subtraction gives 29,108.53 ms.

| What occupied that window | How to recover the number | ms |
|---|---|---:|
| Item 02, first call | 4475.79 − 3127.30 | 1348.49 |
| Other calls | Sum of arrival minus start for calls 4 through 21 | 26082.50 |
| Time outside calls before the final response | 3127.30 − 3125.88 + 30605.53 − 4475.79 − 26082.50 | 48.66 |
| Item 02, second call | 32081.47 − 30605.53 | 1475.94 |
| Local review | 32234.41 − 32081.47 | 152.94 |
| **Sum** | **1348.49 + 26082.50 + 48.66 + 1475.94 + 152.94** | **29108.53** |

The gap *within* item 02 is a different interval. Its first reply arrived at 4,475.79 ms. Its second call began at 30,605.53 ms. The difference is 26,129.74 ms. That interval includes the work on other calls and the gaps between them.

The [calculator](../lib/analysis.mjs) uses integer hundredths of a millisecond. It clips every call to the chosen window. Item 03 in the same run has already had its first pass when item 02 finishes. Charging it again would overstate the next delay. Gaps may include earlier reviews, local I/O and scheduling. The trace cannot split those components further.

These observations describe the six runs. Changes in cache, output length or thermal state could affect another run. Comparing these rows cannot isolate a causal effect of scheduling.

## Use your own measurements

Use the [sample CSV](../traces/harbor-paired.csv) as a template. Keep just the seven numeric or categorical fields. The parser accepts one serial worker, up to 1,000 items and two passes per item. Keep each numeric ID identical across passes. The second pass must have a ready time and decision. Calls must start at or after the end of the previous call and any local review.

Open the HTML locally, choose **Open a CSV**, select an item and move the time cutoff. **Save decisions** writes the interval breakdown for every item using the selected starting rule. Local files stay in the browser tab and have no published receipt.

The command line works without dependencies for local CSV analysis. The third argument is the item ID as recorded, including any leading zeroes.

```sh
node scripts/explain.mjs csv traces/jade-paired.csv 03 preview
node scripts/explain.mjs csv traces/harbor-lead.csv 03 previous
node scripts/explain.mjs csv traces/harbor-lead.csv 03 origin
```

## What the receipt covers

The workflow follows Knolo's [pack and mount guide](https://github.com/HiveForensics-AI/knolo-core/blob/main/docs/guides/pack-share-mount.md) and [receipt guide](https://github.com/HiveForensics-AI/knolo-core/blob/main/docs/guides/receipt-bundle.md).

1. `knolo-box` indexes exactly six named Markdown files in a temporary publisher home. Only `skills.v5`, its read policy and the two pin values go into [pack](../pack/).
2. A separate temporary receiver mounts the image by byte digest. `knolo_verify` checks the mount. `knolo_search` requests one named trace. CLI 6.2.11 exports the query receipt. The CLI then verifies it and emits a citation.
3. The Harbor lead query returned bytes [0, 1600). Its [receipt](../evidence/harbor-lead/query.receipt.json) identifies the object and root. The [reader](../lib/evidence.mjs) requests that object through `knolo_get` at the same root, first at offset 0 and then at 1600. Together the reads cover [0, 1894). The additional read is documented separately in [analysis.json](../evidence/harbor-lead/analysis.json).
4. The reader compares each page with the mounted object's bytes and compares the document body with its source. It extracts the CSV from the MCP responses and calculates the intervals. Replay compares the derived tables and original CLI outputs, while allowing new query IDs and timestamps.

To create a fresh local edition in a **separate checkout**, run `npm run publishable` followed by `npm run explorer` after installation. The first command replaces the local pack and evidence. The second embeds the tables and citation metadata in standalone HTML and redraws the SVG. Neither command publishes anything online.

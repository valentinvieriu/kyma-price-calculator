# Guided links

Guided is the calculator's front door: a few questions about what someone runs, answered with the Kyma cluster they need (machine type, VM size, autoscaler minimum and maximum) and its price. A tool that already knows what someone runs, such as a Cloud Foundry migration tool or an AI assistant, can skip the questions and open Guided with the answers filled in. The whole input is in the URL hash, so nothing is sent to a server.

```
#mode=simple&guide=<answers>
```

`<answers>` is a `GuidedAnswers` object (see [guidedState.ts](../src/modes/simple/guidedState.ts)) as JSON, encoded as URL-safe Base64 (`+` as `-`, `/` as `_`, no `=` padding), UTF-8 before encoding. In JavaScript: `Buffer.from(JSON.stringify(answers)).toString('base64url')`.

`config=<configuration>` may be added, but it is optional. Answers alone open the estimate they produce, because Guided derives the configuration from them. When both are present, the configuration is shown as it is, and Guided notes that its answers no longer match if the two disagree. Send the answers alone unless you have a reason not to.

An AI assistant should produce exactly this object: one JSON value with the fields below, and nothing else. Everything it needs to decide is a field of the object.

## GuidedAnswers

All fields are optional in practice (see [What happens to wrong values](#what-happens-to-wrong-values)), but a tool should send all of them so the link says what it means.

| Field         | Type                         | Meaning                                                                       |
| ------------- | ---------------------------- | ----------------------------------------------------------------------------- |
| `origin`      | `"cloud-foundry"` or `"new"` | Where the estimate starts from. Only changes how the questions are worded     |
| `sizing`      | `"apps"` or `"total"`        | Sized from the list `apps`, or from the single number `memoryGib`             |
| `apps`        | `GuidedApp[]`                | The applications. Used when `sizing` is `"apps"`                              |
| `memoryGib`   | number                       | Total application memory in GiB. Used when `sizing` is `"total"`              |
| `peakFactor`  | number                       | Capacity needed at busy times, relative to normal. `1` means a fixed size     |
| `loadPercent` | number                       | Share of the running hours spent at the peak. Only used when `peakFactor` > 1 |
| `dataGib`     | number                       | Data the applications keep on persistent volumes, without the cluster's own   |
| `services`    | string[]                     | Backing services in use. Billed separately, so they only appear in the recap  |
| `redisTier`   | string                       | The Redis cache provisioned through Kyma, the one service on this bill        |

### GuidedApp

| Field       | Type   | Meaning                                                     |
| ----------- | ------ | ----------------------------------------------------------- |
| `name`      | string | Label only. Never used in arithmetic. At most 40 characters |
| `instances` | number | How many instances run, whole number from 1 to 100          |
| `memoryMb`  | number | Memory of one instance in MB, as Cloud Foundry states it    |

### Allowed values

- `memoryMb`: one of `128, 256, 512, 1024, 2048, 4096, 8192, 16384, 32768, 65536` (`MEMORY_OPTIONS_MB`). A manifest value such as `750M` has to be rounded up to the next option by the sender; the in-app importer does this.
- `peakFactor`: `1` (steady) or one of `1.5, 2, 3` (`PEAK_FACTORS`).
- `loadPercent`: one of the load profiles in [loadProfiles.ts](../src/state/nodes/loadProfiles.ts).

  | `loadPercent` | Profile        | Meaning                                     |
  | ------------- | -------------- | ------------------------------------------- |
  | `12`          | Daily peaks    | About 4 hours a day at maximum on weekdays  |
  | `30`          | Business hours | About 10 hours a day at maximum on weekdays |
  | `60`          | Heavy use      | About 14 hours a day at maximum, every day  |

- `services`: any of `postgresql`, `hana`, `object-store`, `messaging`, `other` (`BACKING_SERVICES`). They do not change the price; they are listed in the result as billed on their own.
- `redisTier`: a tier key from [config.json](../src/config.json), `None` for no Kyma Redis, or `Standard1` to `Standard8`, `Premium1` to `Premium6`. Leave it at `None` for anything new: Kyma's own Redis cache is a legacy offering, and Guided says so.

### Limits (`GUIDED_LIMITS`)

| Field       | Minimum | Maximum | Step |
| ----------- | ------- | ------- | ---- |
| `apps`      | 0       | 30      | n/a  |
| `instances` | 1       | 100     | 1    |
| `memoryGib` | 1       | 76800   | 1    |
| `dataGib`   | 0       | 3168    | 1    |

`memoryGib` tops out at 300 machines of 256 GiB, the largest cluster the calculator can size. `dataGib` is the 3200 GiB storage maximum minus the cluster's own free 32 GiB block. Guided adds that block itself, so `dataGib` is the applications' data alone. Storage is billed in blocks of 32 GiB, and the result says when a size is rounded up.

## What the answers become

Guided turns the answers into one pool of General Purpose machines and a storage size. The rule is memory-based, like Cloud Foundry, and is in [planCluster.ts](../src/modes/simple/planCluster.ts):

- Each machine gives part of its memory to Kubernetes and the system: a share of every slice (25 % up to 4 GiB, 20 % up to 8 GiB, 10 % up to 16 GiB, 6 % up to 128 GiB, 2 % above), plus 0.1 GiB eviction threshold and 0.5 GiB for system daemons. Applications are packed onto what is left.
- The Kyma modules take 2 GiB once per cluster, wherever they fit.
- An instance must fit on one machine whole. Replicas are spread across machines when that works.
- At least 3 machines. The cheapest size that holds everything wins; at the same price, the one with more memory.
- With `peakFactor` above 1, the cluster may grow to the machines that `peakFactor` times as many instances need, for `loadPercent` of the running hours.

## What happens to wrong values

Guided is forgiving. It corrects what it can and never refuses a link because a value is off. Explain is the opposite and refuses, because a corrected number on a bill is a wrong bill. Guided shows an estimate that the person then reads and edits, so a snapped value is visible in the questions and costs nothing to fix. A link that cannot be decoded at all (not Base64, not JSON, not an object) is the one thing refused: Guided says the answers could not be read and opens the default state.

What `sanitizeAnswers` does:

| Field              | Wrong value                                    | Becomes                                            |
| ------------------ | ---------------------------------------------- | -------------------------------------------------- |
| `origin`           | missing or unknown                             | `"new"`                                            |
| `sizing`           | anything but `"total"`                         | `"apps"`                                           |
| `apps`             | missing, or not a list                         | no applications                                    |
| `apps`             | entries that are not objects                   | dropped                                            |
| `apps`             | more than 30                                   | the first 30                                       |
| `apps[].name`      | not a string                                   | empty; longer than 40 characters is cut            |
| `apps[].instances` | not a number                                   | 1                                                  |
| `apps[].instances` | out of range or fractional                     | rounded and clamped to 1 to 100                    |
| `apps[].memoryMb`  | not one of the allowed sizes (including `750`) | 1024. It is not rounded up, so send a valid size   |
| `memoryGib`        | not a number                                   | 8                                                  |
| `memoryGib`        | out of range or fractional                     | rounded and clamped to 1 to 76800                  |
| `peakFactor`       | not 1.5, 2 or 3                                | 1 (fixed size)                                     |
| `loadPercent`      | not 12, 30 or 60                               | 12                                                 |
| `dataGib`          | not a number                                   | 0                                                  |
| `dataGib`          | out of range or fractional                     | rounded and clamped to 0 to 3168                   |
| `services`         | not a list                                     | none                                               |
| `services`         | unknown ids                                    | dropped; known ids come out in the app's own order |
| `redisTier`        | not a tier key                                 | `"None"`                                           |

Two cases to know about. An empty `apps` list is valid and means no applications, so the cluster is the 3-machine minimum with the Kyma modules. A missing `apps` field means the same: no applications, never the example ones, so a link only ever shows what it carries. A link with `sizing` set to `"total"` does not need `apps`.

## Worked example

A Cloud Foundry team moves three applications: `orders` (2 instances of 512 MB), `billing` (2 of 1 GB) and `report-worker` (1 of 2 GB). Busy times need twice the capacity, at daily peaks. They keep 64 GiB of data on volumes and use PostgreSQL and messaging services.

```js
const answers = {
  origin: 'cloud-foundry',
  sizing: 'apps',
  apps: [
    { name: 'orders', instances: 2, memoryMb: 512 },
    { name: 'billing', instances: 2, memoryMb: 1024 },
    { name: 'report-worker', instances: 1, memoryMb: 2048 },
  ],
  memoryGib: 8,
  peakFactor: 2,
  loadPercent: 12,
  dataGib: 64,
  services: ['postgresql', 'messaging'],
  redisTier: 'None',
};
```

Encoded with Node, and decoded again to check the round trip (this prints `true`):

```bash
node -e '
const a = { origin: "cloud-foundry", sizing: "apps", apps: [
  { name: "orders", instances: 2, memoryMb: 512 },
  { name: "billing", instances: 2, memoryMb: 1024 },
  { name: "report-worker", instances: 1, memoryMb: 2048 } ],
  memoryGib: 8, peakFactor: 2, loadPercent: 12, dataGib: 64,
  services: ["postgresql", "messaging"], redisTier: "None" };
const e = Buffer.from(JSON.stringify(a)).toString("base64url");
console.log(e);
console.log(JSON.stringify(JSON.parse(Buffer.from(e, "base64url").toString())) === JSON.stringify(a));
'
```

The link:

```
https://<host>/#mode=simple&guide=eyJvcmlnaW4iOiJjbG91ZC1mb3VuZHJ5Iiwic2l6aW5nIjoiYXBwcyIsImFwcHMiOlt7Im5hbWUiOiJvcmRlcnMiLCJpbnN0YW5jZXMiOjIsIm1lbW9yeU1iIjo1MTJ9LHsibmFtZSI6ImJpbGxpbmciLCJpbnN0YW5jZXMiOjIsIm1lbW9yeU1iIjoxMDI0fSx7Im5hbWUiOiJyZXBvcnQtd29ya2VyIiwiaW5zdGFuY2VzIjoxLCJtZW1vcnlNYiI6MjA0OH1dLCJtZW1vcnlHaWIiOjgsInBlYWtGYWN0b3IiOjIsImxvYWRQZXJjZW50IjoxMiwiZGF0YUdpYiI6NjQsInNlcnZpY2VzIjpbInBvc3RncmVzcWwiLCJtZXNzYWdpbmciXSwicmVkaXNUaWVyIjoiTm9uZSJ9
```

Working it through by hand with the rules above: the instances add up to 5 GiB, 7 GiB with the Kyma modules. A 2 CPU - 8GiB machine keeps 2.4 GiB for the system and leaves 5.6 GiB for pods, so three of them hold everything and are the cheapest cluster. At peak, twice the instances (12 GiB with the modules) still fit on three machines of 16.8 GiB, so the cluster does not need to grow. This has not been compared with what the page shows; open the link to see the real result.

## Versioning

`GuidedAnswers` has no version field. Unknown extra keys are ignored, and every field falls back to a safe value, so adding an optional field stays compatible both ways: older pages ignore it, and links without it keep working. Renaming or removing a field, or changing what a number means, would break existing links, so it needs a `v` field first. Until that exists, treat the field list above as the contract.

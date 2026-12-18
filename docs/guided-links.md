# Guided links

The bare address offers Guided and Advanced. Link to `#mode=simple` to choose a workload directly. Both choices open the same single-page form. A Cloud Foundry migration tool or an AI assistant can also open Guided at **Applications** with the answers filled in. The whole input is in the URL hash, so nothing is sent to a server.

Older links with `view=result` still restore the same answers, configuration and pricing. The live form shows the estimate directly. Editing the estimate removes the obsolete `view` parameter.

```
#mode=simple&guide=<answers>
```

`<answers>` is a `GuidedAnswers` object (see [guidedState.ts](../src/modes/simple/guidedState.ts)) as JSON, encoded as URL-safe Base64 (`+` as `-`, `/` as `_`, no `=` padding), UTF-8 before encoding. In JavaScript: `Buffer.from(JSON.stringify(answers)).toString('base64url')`.

`config=<configuration>` may be added, but it is optional. Answers alone open the estimate they produce, because Guided derives the configuration from them. When both are present, Guided uses the supplied configuration. It warns if the cluster differs from the answers. Pricing (`hoursPerMonth` and `conversionRate` in `config`) is independent of sizing. Changing either value keeps the answers in sync, and editing answers retains the price per CU and running hours. Send the answers alone unless you have a reason not to.

An AI assistant should produce exactly this object: one JSON value with the fields below, and nothing else. Everything it needs to decide is a field of the object.

## GuidedAnswers

All fields are optional in practice (see [What happens to wrong values](#what-happens-to-wrong-values)), but a tool should send all of them so the link says what it means.

| Field         | Type                         | Meaning                                                                            |
| ------------- | ---------------------------- | ---------------------------------------------------------------------------------- |
| `origin`      | `"cloud-foundry"` or `"new"` | Where the estimate starts from. Only changes how the questions are worded          |
| `sizing`      | `"apps"` or `"total"`        | Sized from the list `apps`, or from the single number `memoryGib`                  |
| `apps`        | `GuidedApp[]`                | The applications. Used when `sizing` is `"apps"`                                   |
| `memoryGib`   | number                       | Total application memory in GiB. Used when `sizing` is `"total"`                   |
| `peakFactor`  | number                       | Capacity needed at busy times, relative to normal. `1` means a fixed size          |
| `loadPercent` | number                       | Share of the running hours spent at the peak. Only used when `peakFactor` > 1      |
| `dataGib`     | number                       | Data the applications keep on persistent volumes, without the cluster's own        |
| `modules`     | `"default"` or `"minimal"`   | The Kyma modules the cluster runs. Default `"default"`, see below                  |
| `services`    | string[]                     | Backing services the applications bind to. Not asked in the UI any more, see below |
| `redisTier`   | string                       | The Redis cache provisioned through Kyma, the one service on this bill             |

### GuidedApp

| Field       | Type   | Meaning                                                     |
| ----------- | ------ | ----------------------------------------------------------- |
| `name`      | string | Label only. Never used in arithmetic. At most 40 characters |
| `instances` | number | How many instances run, whole number from 1 to 100          |
| `memoryMb`  | number | Memory of one instance in MB, as Cloud Foundry states it    |

### Allowed values

- `memoryMb`: one of `128, 256, 512, 1024, 2048, 4096, 8192, 16384, 32768, 65536` (`MEMORY_OPTIONS_MB`). A manifest value such as `750M` has to be rounded up to the next option by the sender; the in-app importer does this.
- `peakFactor`: `1` (steady) or one of `1.5, 2, 3` (`PEAK_FACTORS`).
- `loadPercent`: one of the load profiles in [loadProfiles.ts](../src/state/nodes/loadProfiles.ts). Guided asks "Busy Times" as one choice: Steady, or one of the three peak profiles below plus a peak factor.

  | `loadPercent` | Profile        | Meaning                                                                         |
  | ------------- | -------------- | ------------------------------------------------------------------------------- |
  | `0`           | Steady         | At the minimum all the time. In Guided this is `peakFactor` `1`, one fixed size |
  | `12`          | Daily peaks    | About 4 hours a day at maximum on weekdays                                      |
  | `30`          | Business hours | About 10 hours a day at maximum on weekdays                                     |
  | `60`          | Heavy use      | About 14 hours a day at maximum, every day                                      |

  `loadPercent` `0` is a valid profile in Advanced links, but Guided has no peak at zero load: a `peakFactor` above 1 together with `loadPercent` `0` is read as steady (`peakFactor` becomes `1`). In Guided, `12`, `30` and `60` only matter when `peakFactor` is above 1.

- `modules`: `default` or `minimal`. `default` is what SAP provisions without a module list: Istio, API Gateway and the SAP BTP Operator. `minimal` runs the SAP BTP Operator alone. It lowers the memory kept on every machine (no Istio CNI) and on the cluster (no Istio or API Gateway pods), so the same applications can fit on a smaller cluster. The provisioning parameters the page shows for the estimate then carry `"modules": {"list": [{"name": "btp-operator"}]}`; with `default` the `modules` object is left out ([provision.ts](../src/modes/simple/provision.ts)). Links without the field mean `default`.
- `services`: any of `postgresql`, `hana`, `object-store`, `messaging`, `other` (`BACKING_SERVICES`). Guided no longer asks about services. The field is still read, so older links and the Cloud Foundry import keep working, and it only changes the wording of the "billed separately" note: with services it says "Your applications bind to PostgreSQL and Event Mesh or messaging. SAP BTP bills these services separately.", without them it names the usual ones. Services never change the price.
- `redisTier`: a tier key from [config.json](../src/config.json), `None` for no Kyma Redis, or `Standard1` to `Standard8`, `Premium1` to `Premium6`. Leave it at `None` for anything new: Kyma's own Redis cache is a legacy offering, and Guided says so.

### Limits (`GUIDED_LIMITS`)

| Field       | Minimum | Maximum | Step |
| ----------- | ------- | ------- | ---- |
| `apps`      | 0       | 30      | n/a  |
| `instances` | 1       | 100     | 1    |
| `memoryGib` | 1       | 76800   | 1    |
| `dataGib`   | 0       | 3168    | 1    |

`memoryGib` tops out at 300 machines of 256 GiB, the largest cluster the calculator can size. `dataGib` is the 3200 GiB storage maximum minus the cluster's own free 32 GiB block. Guided adds that block itself, so `dataGib` is the applications' data alone. Storage is billed in blocks of 32 GiB, and the form explains the block size.

## What the answers become

Guided turns the answers into one pool of General Purpose machines, one persistent volume of `dataGib` (none at 0) and at most one Redis cache. Advanced can then add more volumes, shares, snapshots and caches. The rule is memory-based, like Cloud Foundry, and is in [planCluster.ts](../src/calculatorFunctions/sizing/planCluster.ts). It starts from what Kubernetes and Kyma keep for themselves and packs the applications onto what is left:

- Per machine, on every machine of every pool: 1 GiB `kubeReserved` and 0.1 GiB eviction threshold (the Gardener kubelet defaults), 0.5 GiB for Gardener's node daemons (an estimate), and, with the default modules, 0.5 GiB for the Istio CNI that runs on every node.
- Per cluster, spread evenly over the machines of the base pool: the Kyma modules (istiod 2 replicas of 0.5 GiB, the Istio ingress gateway 3 replicas of 0.125 GiB, the module controllers and the SAP BTP Operator) plus 1.5 GiB of cluster services such as DNS and metrics (an estimate). With `modules` set to `minimal` only the SAP BTP Operator remains.
- These figures are calibrated so that the smallest cluster, 3 machines of 2 vCPU and 8 GiB, keeps roughly 40 % of its memory for the infrastructure, as SAP documents: 9.5 of 24 GiB, 39.7 %.
- Each listed instance must fit on one node. Guided tries the largest instances first and places each on the first node with enough memory. The illustration groups each application's instances on its own node if they all fit that way on the chosen cluster. This example makes no redundancy guarantee. With only a total, Guided assumes the memory can be divided evenly across the nodes.
- At least 3 machines. The cheapest size that holds everything wins; at the same price, the one with more memory.
- With `peakFactor` above 1, the cluster may grow to the machines that `peakFactor` times as many instances need, for `loadPercent` of the running hours. The machines the autoscaler adds run applications only, so they carry the per-machine reserve but none of the per-cluster modules.

Sources: [SAP Help, Sizing](https://help.sap.com/docs/btp/comparison-btp-runtimes/sizing), [Gardener API reference](https://gardener.cloud/docs/gardener/api-reference/core/) and [Kyma Istio default configuration](https://kyma-project.io/external-content/istio/docs/user/00-15-overview-istio-setup).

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
| `peakFactor`       | any value, with `loadPercent` 0                | 1 (steady)                                         |
| `loadPercent`      | not 0, 12, 30 or 60                            | 12                                                 |
| `dataGib`          | not a number                                   | 0                                                  |
| `dataGib`          | out of range or fractional                     | rounded and clamped to 0 to 3168                   |
| `modules`          | missing, or anything but `"minimal"`           | `"default"`                                        |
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

The planning functions of `planCluster.ts`, run on these answers, give three machines of 2 CPU - 8GiB RAM. Each machine keeps 2.1 GiB (1 + 0.1 + 0.5 + 0.5) and leaves 5.9 GiB, 17.7 GiB for the cluster. The applications take 5 GiB and the Kyma modules with the cluster services 3.22 GiB, so about 8.2 GiB of 17.7 are used. At the peak, twice the instances (10 GiB with the modules and services 13.2 GiB) still fit on the same three machines, so the autoscaler maximum stays at 3 and the cluster keeps one size (Guided says so under Busy Times). The configuration is one pool of three 2 CPU - 8GiB RAM machines, one persistent volume of 64 GiB (the cluster's own free 32 GiB is not listed) and no Redis.

At the default 720 hours and one euro per Capacity Unit that costs 806.40 CU: 777.60 for the machines (3 × 3 × 0.12 × 720) and 28.80 for the volume (2 blocks, 2 × 0.02 × 720). With `"modules": "minimal"` the same applications also give three machines of that size, because 5 GiB still fits in 19.2 GiB, so the price is the same here.

## Versioning

`GuidedAnswers` has no version field. Unknown extra keys are ignored, and every field falls back to a safe value, so adding an optional field stays compatible both ways: older pages ignore it, and links without it keep working. Renaming or removing a field, or changing what a number means, would break existing links, so it needs a `v` field first. Until that exists, treat the field list above as the contract.

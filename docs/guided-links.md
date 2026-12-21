# Guided links

Choose **Open Guided** or link to `#mode=simple` to start with two editable applications. A migration tool can supply a list directly. A link with just `config` preserves it until the visitor chooses to start with applications.

Older links with `view=result` still restore the same answers, configuration and pricing. The live form shows the estimate directly. Editing the estimate removes the obsolete `view` parameter.

```
#mode=simple&guide=<answers>
```

`<answers>` is a `GuidedAnswers` object (see [guidedState.ts](../src/modes/simple/guidedState.ts)) as JSON, encoded as URL-safe Base64 (`+` as `-`, `/` as `_`, no `=` padding), UTF-8 before encoding. In JavaScript: `Buffer.from(JSON.stringify(answers)).toString('base64url')`.

`config=<configuration>` may be added, but it is optional. Answers alone open the estimate they produce, because Guided derives the configuration from them. When both are present, Guided uses the supplied configuration. It warns if the cluster differs from the answers. Pricing (`hoursPerMonth` and `conversionRate` in `config`) is independent of sizing. Changing either value keeps the answers in sync, and editing answers retains the price per CU and running hours. Send the answers alone unless you have a reason not to.

Send the answers as a single JSON object. Include only names and settings safe to share. Anyone who receives the URL can read them.

## GuidedAnswers

Use version 2 for new links. Omitted values take the defaults described below. Old links with no version or `v: 1` retain their original semantics.

| Field         | Type                         | Meaning                                                                                            |
| ------------- | ---------------------------- | -------------------------------------------------------------------------------------------------- |
| `v`           | number                       | Set to `2` for current answers.                                                                    |
| `priority`    | `"cost"` or `"resilience"`   | Selects a shared or dedicated application pool. Omit for legacy estimates, including total memory. |
| `origin`      | `"cloud-foundry"` or `"new"` | Historical origin used to recognize old examples. Both open the same form.                         |
| `sizing`      | `"apps"` or `"total"`        | Sized from the list `apps`, or from the single number `memoryGib`                                  |
| `apps`        | `GuidedApp[]`                | The applications. Used when `sizing` is `"apps"`                                                   |
| `memoryGib`   | number                       | Total application memory in GiB. Used when `sizing` is `"total"`                                   |
| `peakFactor`  | number                       | Capacity needed at busy times, relative to normal. `1` means a fixed size                          |
| `loadPercent` | number                       | Share of the running hours spent at the peak. Only used when `peakFactor` > 1                      |
| `dataGib`     | number                       | Optional unassigned storage from old estimates, default 0.                                         |
| `modules`     | `"default"` or `"minimal"`   | Overrides the module set for the selected priority.                                                |
| `services`    | string[]                     | Backing services the applications bind to. Not asked in the UI any more, see below                 |
| `redisTier`   | string                       | The Redis cache provisioned through Kyma, the one service on this bill                             |

### GuidedApp

| Field       | Type   | Meaning                                                                             |
| ----------- | ------ | ----------------------------------------------------------------------------------- |
| `name`      | string | Label only. Never used in arithmetic. At most 40 characters                         |
| `instances` | number | Existing baseline from the source system, 1 to 100. New applications start at 1.    |
| `vcpus`     | number | CPU request per instance. Omission retains memory-only sizing for that application. |
| `volumeGib` | number | Optional persistent storage for this app. Omit or set to 0 for none.                |
| `memoryMb`  | number | Memory of one instance in MB, as Cloud Foundry states it                            |

### Allowed values

- `memoryMb`: one of `128, 256, 512, 1024, 2048, 4096, 8192, 16384, 32768, 65536` (`MEMORY_OPTIONS_MB`). A manifest value such as `750M` has to be rounded up to the next option by the sender; the in-app importer does this.
- `vcpus` accepts `0.125, 0.25, 0.5, 1, 2, 4, 8, 16, 32`. Manual Cloud Foundry imports assume 0.5 vCPU per instance until edited.
- `peakFactor` accepts `1` for steady demand or `1.5, 2, 3` for peaks. Guided proposes double demand when choosing a busy profile. To override it use **Optional Settings → Peak Demand**.
- `loadPercent`: one of the load profiles in [loadProfiles.ts](../src/state/nodes/loadProfiles.ts). Guided asks "Busy Times" as one choice: Steady, or one of the three peak profiles below plus a peak factor.

  | `loadPercent` | Profile        | Meaning                                                                         |
  | ------------- | -------------- | ------------------------------------------------------------------------------- |
  | `0`           | Steady         | At the minimum all the time. In Guided this is `peakFactor` `1`, one fixed size |
  | `12`          | Daily peaks    | About 4 hours a day at maximum on weekdays                                      |
  | `30`          | Business hours | About 10 hours a day at maximum on weekdays                                     |
  | `60`          | Heavy use      | About 14 hours a day at maximum, every day                                      |

  With version 2, a factor above 1 requires a nonzero load profile. A factor of 1 keeps the pool fixed even if the last selected profile remains in the link.

- **Lower Cost** (`cost`) starts with `minimal`, the SAP BTP Operator alone. **Higher Resilience** (`resilience`) starts with `default`, including Istio and API Gateway. Set `modules` explicitly to override a preset. Changing priority restores the selected preset’s modules. Older links without a priority and module choice keep `default`. See [provisioning](./provisioning.md).
- `services`: any of `postgresql`, `hana`, `object-store`, `messaging`, `other` (`BACKING_SERVICES`). Guided no longer asks about services. The field is still read, so older links and the Cloud Foundry import keep working, and it only changes the wording of the "billed separately" note: with services it says "Your applications bind to PostgreSQL and Event Mesh or messaging. SAP BTP bills these services separately.", without them it names the usual ones. Services never change the price.
- `redisTier`: a tier key from [config.json](../src/config.json), `None` for no Kyma Redis, or `Standard1` to `Standard8`, `Premium1` to `Premium6`. Leave it at `None` for anything new: Kyma's own Redis cache is a legacy offering, and Guided says so.

### Limits (`GUIDED_LIMITS`)

| Field       | Minimum | Maximum | Step |
| ----------- | ------- | ------- | ---- |
| `apps`      | 0       | 30      | n/a  |
| `instances` | 1       | 100     | 1    |
| `memoryGib` | 1       | 76800   | 1    |
| `dataGib`   | 0       | 3168    | 1    |
| `volumeGib` | 0       | 3200    | 1    |

The limit is 20 nonzero volumes including any unassigned `dataGib`, which stays first in Advanced. Each application has one storage amount independent of its replica count. The pricing core rounds each amount up separately to 32 GiB blocks. The cluster’s own operational block is already included.

## What the answers become

Guided uses [planCluster.ts](../src/calculatorFunctions/sizing/planCluster.ts) to fit complete instances on General Purpose nodes. It reserves 20% of each node’s CPU for planning. This is an estimator assumption. The legacy total-memory path assumes evenly divisible memory.

- **Lower Cost** packs apps on the base pool alongside Kyma. **Higher Resilience** keeps the smallest fixed three-node base pool and adds a separate HA application pool with at least three nodes. It plans at least three instances per app and places one per zone before allocating extra instances. Both configurations use the [shared pricing engine](./pricing-explained.md). The cost difference comes from the chosen node sizes and hours. There is no separate HA fee.
- HA assumes three [availability zones](https://help.sap.com/docs/btp/sap-business-technology-platform/availability-zones-in-kyma-environment) within one supported region. Configure replica placement, application autoscaling and data replication when deploying.

- Per machine, on every machine of every pool: 1 GiB `kubeReserved` and 0.1 GiB eviction threshold (the Gardener kubelet defaults), 0.5 GiB for Gardener's node daemons (an estimate), and, with the default modules, 0.5 GiB for the Istio CNI that runs on every node.
- Per cluster, spread evenly over the machines of the base pool: the Kyma modules (istiod 2 replicas of 0.5 GiB, the Istio ingress gateway 3 replicas of 0.125 GiB, the module controllers and the SAP BTP Operator) plus 1.5 GiB of cluster services such as DNS and metrics (an estimate). With `modules` set to `minimal` only the SAP BTP Operator remains.
- These figures are calibrated so that the smallest cluster, 3 machines of 2 vCPU and 8 GiB, keeps roughly 40 % of its memory for the infrastructure, as SAP documents: 9.5 of 24 GiB, 39.7 %.
- Each instance must fit on one node. Guided tries the largest requests first and takes the first node with enough CPU and memory in the required zone. Peak demand multiplies each app’s planned instance count and rounds up per application. Only the pool carrying applications scales.
- At least 3 machines. The cheapest size that holds everything wins; at the same price, the one with more memory.
- With `peakFactor` above 1, the cluster may grow to the machines that `peakFactor` times as many instances need, for `loadPercent` of the running hours. The machines the autoscaler adds run applications only, so they carry the per-machine reserve but none of the per-cluster modules.

Sources: [SAP Help, Sizing](https://help.sap.com/docs/btp/comparison-btp-runtimes/sizing), [Gardener API reference](https://gardener.cloud/docs/gardener/api-reference/core/) and [Kyma Istio default configuration](https://kyma-project.io/external-content/istio/docs/user/00-15-overview-istio-setup).

## What happens to wrong values

Version 2 rejects unsupported field values, malformed lists, incompatible priority and sizing choices, invalid peak profiles and invalid storage counts or sizes. Guided explains the problem and keeps any separately supplied valid configuration. Unknown extra keys are ignored. Raw import prompts, repository URLs and transcripts are never serialized.

### Legacy defaults

Older unversioned and version 1 links retain the following normalization rules. Use version 2 to send CPU, storage per application or a priority.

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

## Application migrations

**Explain Examples → Application Migrations in Guided** provides four fictional workloads. **Open in Guided** opens a version 2 link and **Copy Link** shares it. The [migration scenarios](../src/modes/simple/migrationSamples.ts) parse the same manifests as manual import and add estimated CPU, storage and demand.

| Example                 | Manifest                                         | Busy times     | Storage       |
| ----------------------- | ------------------------------------------------ | -------------- | ------------- |
| Employee Leave Requests | [3 applications](samples/leave-requests.yml)     | Business hours | None          |
| Invoice Processing      | [4 applications](samples/invoice-processing.yml) | Daily peaks    | 48 and 16 GiB |
| Online Store            | [6 applications](samples/online-store.yml)       | Heavy use      | 96 GiB        |
| Factory Telemetry       | [5 applications](samples/factory-telemetry.yml)  | Steady         | 256 GiB       |

This example opens a one-app migration with a dedicated application pool.

```json
{
  "v": 2,
  "priority": "resilience",
  "apps": [
    {
      "name": "invoice-api",
      "instances": 2,
      "vcpus": 0.5,
      "memoryMb": 1024,
      "volumeGib": 48
    }
  ],
  "peakFactor": 2,
  "loadPercent": 12
}
```

## Worked example for an unversioned link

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

The writer adds `v: 2` to `GuidedAnswers`. Readers accept earlier payloads and refuse unknown versions. Keep existing field meanings stable when extending the contract.

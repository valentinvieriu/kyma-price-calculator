# Explain links

Explain is a read-only page that shows where a cost comes from. It is opened by a link, and the whole input is in the URL hash, so nothing is sent to a server. There are two kinds of input.

| Link                                                           | Explains                                                                                                                  |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `#mode=explain&config=<configuration>`                         | An **estimate**: one configuration, priced for its billing duration                                                       |
| `#mode=explain&usage=<usage statement>`                        | A **bill**: the quantities that were metered over a billing period                                                        |
| `#mode=explain&usage=<usage statement>&config=<configuration>` | A **bill with the configuration of its cluster**: the bill, and where it landed between the cluster's minimum and maximum |

A bill is not an estimate. It is node-hours, block-hours and Redis hours that were actually metered, so it is sent as a usage statement and priced as it is, never rounded into a configuration.

Both payloads are JSON encoded as URL-safe Base64 (`+` as `-`, `/` as `_`, no `=` padding), UTF-8 before encoding. In JavaScript: `Buffer.from(JSON.stringify(value)).toString('base64url')`.

The configuration (`ConfigSnapshot`) is described in [configSnapshot.ts](../src/state/configSnapshot.ts) and summarised under [Configuration](#configuration). The rest of this page is the usage statement.

## Configuration

Version 3 adds availability zones to each additional pool. Advanced and Explain read the same configuration. The usage statement retains its own version.

```ts
interface ConfigSnapshot {
  v: 3;
  pools: PoolSnapshot[]; // the first is the base pool
  storage: {
    volumes: number[]; // GiB of each application persistent volume
    shares: number[]; // GiB of each NFS share
    snapshots: number[]; // GiB of each retained volume snapshot
  };
  redis: string[]; // tier of each cache, e.g. ["Standard1"]
  hoursPerMonth: number;
  conversionRate: number;
}
```

- Omit `haZones` from the base pool. Each additional pool requires `haZones` in version 3. Use `false` for one zone and `true` for three. Reserve `null` for an older estimate awaiting a choice. The user must choose before generating provisioning JSON.
- `nodes` and `maxNodes` are whole numbers for the entire pool. The minimum is 3 for the base pool or three zones and 0 for one zone. The maximum must be at least 1 and at least the minimum. With `autoscaling: false`, both counts must match. Invalid version 3 placement or ranges are refused with a reason.
- Each pool's `extraVolumeGib` is the requested disk above the machine default per node. Use a whole number from 0 to 100. The page refuses out-of-range values and fractions with a reason.
- Each storage entry is rounded up to 32 GiB blocks on its own, then the entries are added. The cluster's own free 32 GiB volume is never listed.
- Storage sizes are clamped. Entries that are not numbers or not a tier (including `"None"`) are left out. Each list keeps at most `MaxItems` (20) storage entries or `MaxInstances` (10) caches from [config.json](../src/config.json).
- **Version 2** keeps the same lists for storage and Redis. **Version 1** (no `v`) uses `storage: { standardGib, nfsGib, snapshotGib }` and `redisTier`. Each total becomes one entry. The old `standardGib` included the free 32 GiB, so it becomes one volume of `standardGib − 32` (none at 32 or less).
- Both older formats omit `haZones` and keep the original one-node floor for additional pools. A minimum below three implies one zone. At three or more, either layout is possible, so placement remains unspecified. Re-sharing writes version 3 and preserves the price.
- Any other `v` cannot be read, so the link is refused with "The configuration in the link could not be read."

## A bill with its cluster's configuration

A bill is a cost, not an estimate, but what the month could have cost needs the cluster's limits as well as the metered usage. A bill link may therefore carry both payloads, in either order: `#mode=explain&usage=<usage statement>&config=<configuration>`. No new format: the usage statement and the configuration are the two that exist.

- The usage statement is the bill, exactly as without a configuration.
- From the configuration **only the pools matter**: machine type, VM size, the autoscaling flag, `nodes` (the minimum) and `maxNodes` (the maximum). Its storage, Redis, running hours and price per CU are ignored for a bill: those come from the bill (the rate from `rate`, the hours from the period).
- A configuration that cannot be read makes the link refused, like any other unreadable configuration ("The configuration in the link could not be read."). Nothing is shown without it.
- The address keeps both parameters after the page has loaded, byte for byte (`usage` first, then `config`), so a reload or Copy Link gives the same page. A bill link without `config` behaves as before and gets none.

The page then adds a block "Range for This Period" under the status. With `periodHours` the hours of the billed period and `nodeRate` the calculator's hourly Capacity Units of one node of a pool:

- Minimum = Σ over pools of `nodeRate × minimum nodes × periodHours` + the metered CU that is not node-hours.
- Maximum = the same with the maximum nodes.
- Storage, node disks and Redis do not autoscale, so what the bill metered for them counts the same at both ends. A pool that does not autoscale has its maximum equal to its minimum.
- The marker is the billed total. The sentence gives the average number of nodes over the period (metered node-hours divided by `periodHours`) next to the configuration's total minimum and maximum, and how far from the minimum to the maximum the bill landed. A bill within 0.5 % of the minimum is "at the minimum"; one outside the two ends is "below the minimum" or "above the maximum" with the marker at the start or the end of the track; a cluster whose pools are all fixed has no track, only a sentence saying the period costs the same whatever the load.

One configuration cannot describe limits that changed during the period. If a pool's limits were different earlier in the month, a bill can fall outside the range without anything being wrong; the page says so. The calculation is `billRange` in [billRange.ts](../src/modes/explain/billRange.ts), the same function the examples page and its tests use.

## What the page shows

The page has the same shape as Guided's result and Advanced: a heading with Copy Link at the end of its line, cards on the left, and one answer card on the right. The answer card stays in view while the page scrolls only when it fits under the shell bar; a taller card scrolls with the page, whole. On a narrow screen it comes first. There is no mode switch, tabs or collapsible header.

An estimate ends with the legal disclaimer (the same text as in Guided's result and Advanced); a bill does not, because it already says that the invoice remains the reference.

The heading names the page, with one line under it: "Cost Statement · <runtime name>" and the billing period for a bill, "Cost Explanation" and "Estimate, not an invoice" for an estimate. A bill whose charged total differs from the calculator's shows a warning strip under it that gives both figures and the difference.

The **answer card** holds:

- the total as the large figure. An estimate shows "Estimated Cost" with "per month · 3,007 CU" by default or "per month · 3,006.72 CU" at full precision. The period follows the running hours. A matching bill shows "Amount Billed". Bills without a charged total or with a different charge show "Cost at Calculator Prices". Metered amounts keep their precision regardless of display preferences.
- for a bill, its status: "Matches the amount charged", "45.90 EUR less than charged" (or "more than charged") or "No charged amount to compare". When it differs, one row "Charged" below it gives the charged Capacity Units and amount;
- for a bill with a configuration, "Range for This Period" (see above);
- for an estimate, the cost range between minimum and maximum when a pool can scale, or a note that the cluster has a fixed size; it is read only, the estimated figure is only emphasised;
- **Calculation**: the total as a sum, from the hourly usage and the running hours (an estimate) or from the metered usage (a bill), times the price per CU. For a bill, a caption says that each metered quantity is explained with this calculator's prices and that the invoice remains the reference. The link to how Capacity Units are calculated closes it;
- **Runtime** (a bill with labels): subaccount, region and runtime ID.

The cards are:

- **Charges**: every charge with its arithmetic, grouped as worker node pools, storage and additional services, largest first. A short sentence above says what most of the cost pays for and, when there is scale-out, what the nodes added at busy times account for.
- **What One More Costs** (estimate only): the prices of one more node or storage block, side by side on a wide card.
- **Cost Flow**, full width below, for an estimate or a bill with at least three charge lines.
- **Assumptions** (estimate only).

Pool names in the charges are "Base Pool" and "Additional Pool N" for an estimate. A bill uses the `pool` labels it sends.

## Usage statement, version 1

```ts
interface UsageStatementV1 {
  v: 1;
  // Labels for the header, never used in arithmetic.
  runtime?: {
    name?: string;
    id?: string;
    subaccount?: string;
    region?: string;
  };
  // ISO dates (YYYY-MM-DD), the end day included.
  period: { start: string; end: string };
  // EUR per CU actually applied. Default 1. More than 0, at most 10.
  rate?: number;
  // Metered node-hours per machine. `pool` is a label.
  nodes: {
    machineType: string;
    vmSize: string;
    hours: number;
    pool?: string;
  }[];
  // Billable blocks of 32 GiB times hours, free blocks already deducted.
  storage?: {
    standard?: number;
    nfs?: number;
    snapshot?: number;
    nodeDisk?: number;
  };
  redis?: { tier: string; hours: number }[];
  // The CU total the billing service charged.
  chargedCU?: number;
}
```

`machineType`, `vmSize` and `tier` are the names in [config.json](../src/config.json), for example `General Purpose` and `4 CPU - 16GiB RAM`.

How each quantity is priced, with the same rates as the calculator:

| Quantity           | Capacity Units                                                           |
| ------------------ | ------------------------------------------------------------------------ |
| `nodes[].hours`    | hours × compute units of the VM size × 0.12 × machine type factor        |
| `storage.standard` | block-hours × 0.02                                                       |
| `storage.nfs`      | block-hours × 3 × 0.02                                                   |
| `storage.snapshot` | block-hours × 1 × 0.02                                                   |
| `storage.nodeDisk` | block-hours × 0.02 (see [rates.ts](../src/calculatorFunctions/rates.ts)) |
| `redis[].hours`    | hours × (tier GiB ÷ 32) × 0.02                                           |

The amount in EUR is the sum of all Capacity Units times `rate`.

### Strict reading

A corrected value on a bill is a wrong bill, so the page refuses a statement instead of fixing it. It shows what is wrong and explains nothing. Refused: a payload that cannot be decoded, a missing or unreal `period` or one that ends before it starts, an unknown machine type, VM size or Redis tier, a negative or non-numeric quantity, a `nodes` that is not a list, and a `rate` out of range. Unknown extra keys are ignored. Values are never clamped or rounded.

### Checking against the charge

When `chargedCU` is given, the page compares it with its own sum. Within 0.5 % it says the statement matches the charge. Beyond that it shows a warning with both numbers, says in the status by how much and in which direction ("45.90 EUR less than charged"), and explains the bill with the calculator's prices (the figure is then "Cost at Calculator Prices", never "Amount Billed"), so a difference is visible instead of hidden.

### Versioning

`v` is required. Adding optional fields keeps version 1: older pages ignore them. Anything else, such as renaming or removing a field or changing what a number means, bumps `v`. A page that meets a `v` it does not know says the link was made for a newer version.

## Example

A realistic October 2026 for the runtime `prod-eu10`: a base pool of three `4 CPU - 16GiB RAM` nodes all month (31 days is 744 hours, so 2232 node-hours) with 310 node-hours added by the autoscaler, a `hana-sidecar` pool of one `4 CPU - 32GiB RAM` node all month, 3 blocks of persistent volumes and 2 of snapshots all month, at 0.95 EUR per CU. The charged 1651.68 CU is the sum the calculator computes.

```
https://<host>/#mode=explain&usage=eyJ2IjoxLCJydW50aW1lIjp7Im5hbWUiOiJwcm9kLWV1MTAiLCJpZCI6ImIzYzFmMmE0LTdkMWUtNGYwYS05YTUyLTJmNmYxYzBlOGQxMSIsInN1YmFjY291bnQiOiJmaW5hbmNlLXByb2QiLCJyZWdpb24iOiJldTEwIn0sInBlcmlvZCI6eyJzdGFydCI6IjIwMjYtMTAtMDEiLCJlbmQiOiIyMDI2LTEwLTMxIn0sInJhdGUiOjAuOTUsIm5vZGVzIjpbeyJtYWNoaW5lVHlwZSI6IkdlbmVyYWwgUHVycG9zZSIsInZtU2l6ZSI6IjQgQ1BVIC0gMTZHaUIgUkFNIiwiaG91cnMiOjIyMzIsInBvb2wiOiJCYXNlIHBvb2wifSx7Im1hY2hpbmVUeXBlIjoiR2VuZXJhbCBQdXJwb3NlIiwidm1TaXplIjoiNCBDUFUgLSAxNkdpQiBSQU0iLCJob3VycyI6MzEwLCJwb29sIjoiQmFzZSBwb29sLCBhdXRvc2NhbGVkIn0seyJtYWNoaW5lVHlwZSI6Ik1lbW9yeSBJbnRlbnNpdmUiLCJ2bVNpemUiOiI0IENQVSAtIDMyR2lCIFJBTSIsImhvdXJzIjo3NDQsInBvb2wiOiJoYW5hLXNpZGVjYXIifV0sInN0b3JhZ2UiOnsic3RhbmRhcmQiOjIyMzIsInNuYXBzaG90IjoxNDg4fSwiY2hhcmdlZENVIjoxNjUxLjY4fQ
```

## Examples and link builder

`#mode=explain-examples` (for example http://localhost:3000/#mode=explain-examples) opens a page of ready-made Explain links for people building or testing them. It is also available through **Advanced → Share → Explain Examples**.

- **Application Migrations in Guided** opens [sample workloads](./guided-links.md#application-migrations) through **Open in Guided**. **Copy Link** copies their Guided answers. These rows have no Explain JSON to edit. Back returns to the scenarios with the builder draft intact.
- **Scenarios** also lists five Explain and Advanced groups covering bills, bills with the configuration of their cluster, estimates, estimates to edit, and links the page must refuse. An estimate to edit opens in Advanced (`#config=`) instead of Explain, to try editing a configuration such as several volumes, shares, snapshots and Redis caches. **Open** shows the Explain page in the same tab (Back returns), **Copy Link** copies the link, **Edit** loads it into the builder.
- **Link Builder** edits the usage statement and the configuration as JSON, each optional, and checks them with the parser Explain uses: a refused payload shows the page's reasons word for word. Text that is not JSON is sent as it is, so a broken link can be tried too. Quick controls set the price per CU and the billing period, scale every pool's node-hours, and set the charged total to the calculator's sum, 3 % above it, or none. The edits are kept for the browser tab.
- **Result** is the link, its length, and the Explain page it opens in a frame, updated as you type.

The examples live in [examples.ts](../src/modes/explain/examples/examples.ts), and [examples.test.ts](../src/modes/explain/examples/examples.test.ts) opens every one the way the page does: a bill must be read without problems, price above zero and compare with its charged total as stated (a total stated as matching is the sum to the cent); a bill with configuration must fall where it says against the configuration's range over its period (computed by `billRange`, with the figures asserted); an estimate must be read as written; a refused link must be refused with exactly the stated reasons. To add an example, add an entry to `EXAMPLES` with an `id`, a `title` in title case, one sentence on what it `exercises`, and its payload; for a matching bill, write the charged total the test reports. The page and the test pick it up.

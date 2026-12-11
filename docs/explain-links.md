# Explain links

Explain is a read-only page that shows where a cost comes from. It is opened by a link, and the whole input is in the URL hash, so nothing is sent to a server. There are two kinds of input.

| Link                                    | Explains                                                            |
| --------------------------------------- | ------------------------------------------------------------------- |
| `#mode=explain&config=<configuration>`  | An **estimate**: one configuration, priced for its billing duration |
| `#mode=explain&usage=<usage statement>` | A **bill**: the quantities that were metered over a billing period  |

A bill is not an estimate. It is node-hours, block-hours and Redis hours that were actually metered, so it is sent as a usage statement and priced as it is, never rounded into a configuration.

Both payloads are JSON encoded as URL-safe Base64 (`+` as `-`, `/` as `_`, no `=` padding), UTF-8 before encoding. In JavaScript: `Buffer.from(JSON.stringify(value)).toString('base64url')`.

The configuration (`ConfigSnapshot`) is described in [configSnapshot.ts](../src/state/configSnapshot.ts). The rest of this page is the usage statement.

## What the page shows

The title carries the figures: an estimate reads "X € per month" (or per week, per day, per N h, following the running hours), followed by "A – B € with autoscaling" when a pool can scale; a bill reads "X € · 1 – 31 October 2026". Underneath, the sections are:

- **Charges**: every charge with its arithmetic, grouped as worker node pools, storage and additional services, largest first. A short sentence above says what most of the cost pays for and, when there is scale-out, what the nodes added at busy times account for.
- **Calculation**: the total as a sum, from the hourly usage and the running hours (an estimate) or from the metered usage (a bill), times the conversion rate. For a bill, a caption says that each metered quantity is explained with this calculator's prices and that the invoice remains the reference. An estimate also gets "What One More Costs", the prices of one more node or storage block.
- **How Far It Can Move** (estimate only): the cost range between minimum and maximum, or a note that the cluster has a fixed size.
- **Cost Flow** and **Assumptions** (estimate only).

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

When `chargedCU` is given, the page compares it with its own sum. Within 0.5 % it says the statement matches the charge. Beyond that it shows a warning with both numbers and explains the bill with the calculator's prices, so a difference is visible instead of hidden.

### Versioning

`v` is required. Adding optional fields keeps version 1: older pages ignore them. Anything else, such as renaming or removing a field or changing what a number means, bumps `v`. A page that meets a `v` it does not know says the link was made for a newer version.

## Example

A realistic October 2026 for the runtime `prod-eu10`: a base pool of three `4 CPU - 16GiB RAM` nodes all month (31 days is 744 hours, so 2232 node-hours) with 310 node-hours added by the autoscaler, a `hana-sidecar` pool of one `4 CPU - 32GiB RAM` node all month, 3 blocks of persistent volumes and 2 of snapshots all month, at 0.95 EUR per CU. The charged 1651.68 CU is the sum the calculator computes.

```
https://<host>/#mode=explain&usage=eyJ2IjoxLCJydW50aW1lIjp7Im5hbWUiOiJwcm9kLWV1MTAiLCJpZCI6ImIzYzFmMmE0LTdkMWUtNGYwYS05YTUyLTJmNmYxYzBlOGQxMSIsInN1YmFjY291bnQiOiJmaW5hbmNlLXByb2QiLCJyZWdpb24iOiJldTEwIn0sInBlcmlvZCI6eyJzdGFydCI6IjIwMjYtMTAtMDEiLCJlbmQiOiIyMDI2LTEwLTMxIn0sInJhdGUiOjAuOTUsIm5vZGVzIjpbeyJtYWNoaW5lVHlwZSI6IkdlbmVyYWwgUHVycG9zZSIsInZtU2l6ZSI6IjQgQ1BVIC0gMTZHaUIgUkFNIiwiaG91cnMiOjIyMzIsInBvb2wiOiJCYXNlIHBvb2wifSx7Im1hY2hpbmVUeXBlIjoiR2VuZXJhbCBQdXJwb3NlIiwidm1TaXplIjoiNCBDUFUgLSAxNkdpQiBSQU0iLCJob3VycyI6MzEwLCJwb29sIjoiQmFzZSBwb29sLCBhdXRvc2NhbGVkIn0seyJtYWNoaW5lVHlwZSI6Ik1lbW9yeSBJbnRlbnNpdmUiLCJ2bVNpemUiOiI0IENQVSAtIDMyR2lCIFJBTSIsImhvdXJzIjo3NDQsInBvb2wiOiJoYW5hLXNpZGVjYXIifV0sInN0b3JhZ2UiOnsic3RhbmRhcmQiOjIyMzIsInNuYXBzaG90IjoxNDg4fSwiY2hhcmdlZENVIjoxNjUxLjY4fQ
```

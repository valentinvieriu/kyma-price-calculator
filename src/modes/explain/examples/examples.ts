import type { LinkProblem } from '../../../state/modeState';
import {
  ConfigSnapshot,
  DEFAULT_SNAPSHOT,
} from '../../../state/configSnapshot';
import { CONFIG_UNREADABLE } from '../../../state/modeState';
import type { UsageStatementV1 } from '../usageStatement';

// Ready-made links into Explain: what the examples page lists and opens, and
// what examples.test.ts checks, so an example can never silently stop
// showing what it says. Names are the ones in config.json; every charged
// total is the sum the calculator computes, unless the example is about a
// difference. To add one, see docs/explain-links.md.

export type ExampleGroup = 'bill' | 'pair' | 'estimate' | 'edit' | 'refused';

export const EXAMPLE_GROUPS: { id: ExampleGroup; title: string }[] = [
  { id: 'bill', title: 'Bills' },
  { id: 'pair', title: 'Bills with Configuration' },
  { id: 'estimate', title: 'Estimates' },
  { id: 'edit', title: 'Estimates to Edit in Advanced' },
  { id: 'refused', title: 'Refused Links' },
];

// How the bill's charged total compares with the calculator's sum.
export type ChargeCheck = 'matches' | 'differs' | 'none';

// Where a bill falls against what its configuration costs over the same
// period, between every pool at its minimum and every pool at its maximum.
export type RangeCheck = 'at-minimum' | 'near-maximum' | 'below-minimum';

interface ExampleBase {
  id: string;
  // Title case, as listed.
  title: string;
  // One sentence: what opening it shows or tests.
  exercises: string;
}

export interface BillExample extends ExampleBase {
  group: 'bill';
  usage: UsageStatementV1;
  charge: ChargeCheck;
}

// A bill with the configuration of its cluster, for the comparison of the
// month with the pools' minimum and maximum.
export interface PairExample extends ExampleBase {
  group: 'pair';
  usage: UsageStatementV1;
  config: ConfigSnapshot;
  charge: ChargeCheck;
  range: RangeCheck;
}

export interface EstimateExample extends ExampleBase {
  group: 'estimate';
  // The configuration as the page reads it.
  config: ConfigSnapshot;
  // What the link carries instead, when that is an older version the page
  // upgrades on reading.
  sends?: unknown;
}

// A configuration that opens in Advanced, to try editing it, for example the
// item lists of storage and services.
export interface EditExample extends ExampleBase {
  group: 'edit';
  config: ConfigSnapshot;
}

// A link the page must refuse, and exactly what it says about it.
export interface RefusedExample extends ExampleBase {
  group: 'refused';
  // JSON that is sent encoded, whatever it holds.
  usage?: unknown;
  config?: unknown;
  // Text that is not JSON, sent encoded as it is.
  usageText?: string;
  configText?: string;
  problem: LinkProblem;
  details: string[];
}

export type ExplainExample =
  | BillExample
  | PairExample
  | EstimateExample
  | EditExample
  | RefusedExample;

// What the page says when a configuration cannot be decoded (urlSync).
export { CONFIG_UNREADABLE };

const october = { start: '2026-10-01', end: '2026-10-31' };
const november = { start: '2026-11-01', end: '2026-11-30' };

// The example in docs/explain-links.md: October 2026 of prod-eu10.
const prodEu10: UsageStatementV1 = {
  v: 1,
  runtime: {
    name: 'prod-eu10',
    id: 'b3c1f2a4-7d1e-4f0a-9a52-2f6f1c0e8d11',
    subaccount: 'finance-prod',
    region: 'eu10',
  },
  period: october,
  rate: 0.95,
  nodes: [
    {
      machineType: 'General Purpose',
      vmSize: '4 CPU - 16GiB RAM',
      hours: 2232,
      pool: 'Base Pool',
    },
    {
      machineType: 'General Purpose',
      vmSize: '4 CPU - 16GiB RAM',
      hours: 310,
      pool: 'Base Pool, Autoscaled',
    },
    {
      machineType: 'Memory Intensive',
      vmSize: '4 CPU - 32GiB RAM',
      hours: 744,
      pool: 'hana-sidecar',
    },
  ],
  storage: { standard: 2232, snapshot: 1488 },
  chargedCU: 1651.68,
};

// A small development runtime for November, priced at different rates.
const devUs10 = (rate: number): UsageStatementV1 => ({
  v: 1,
  runtime: { name: 'dev-us10', subaccount: 'team-dev', region: 'us10' },
  period: november,
  rate,
  nodes: [
    {
      machineType: 'General Purpose',
      vmSize: '2 CPU - 8GiB RAM',
      hours: 2160,
      pool: 'Base Pool',
    },
  ],
  storage: { standard: 720 },
  chargedCU: 792,
});

// The cluster behind the "Bills with Configuration" examples: two pools that
// scale, persistent volumes and snapshots. Per hour it costs 2.00 CU with
// every pool at its minimum and 4.40 CU at its maximum, so 1440 CU and
// 3168 CU over November's 720 hours.
const scalingCluster: ConfigSnapshot = {
  v: 3,
  pools: [
    {
      machineType: 'General Purpose',
      vmSize: '4 CPU - 16GiB RAM',
      autoscaling: true,
      nodes: 3,
      maxNodes: 6,
      extraVolumeGib: 0,
      loadPercent: 20,
    },
    {
      machineType: 'Memory Intensive',
      vmSize: '4 CPU - 32GiB RAM',
      autoscaling: true,
      haZones: false,
      nodes: 1,
      maxNodes: 3,
      extraVolumeGib: 0,
      loadPercent: 10,
    },
  ],
  // 2 blocks of volumes, 2 blocks of snapshots.
  storage: { volumes: [64], shares: [], snapshots: [64] },
  redis: [],
  hoursPerMonth: 720,
  conversionRate: 0.95,
};

// November of the scaling cluster: node-hours of each pool at its minimum
// and the hours its autoscaler added, the storage as configured.
const scalingBill = (
  base: number,
  baseAdded: number,
  sidecar: number,
  sidecarAdded: number,
  storageHours: number,
  chargedCU: number,
): UsageStatementV1 => ({
  v: 1,
  runtime: { name: 'shop-eu20', subaccount: 'webshop', region: 'eu20' },
  period: november,
  rate: 0.95,
  nodes: [
    {
      machineType: 'General Purpose',
      vmSize: '4 CPU - 16GiB RAM',
      hours: base,
      pool: 'Base Pool',
    },
    ...(baseAdded > 0
      ? [
          {
            machineType: 'General Purpose',
            vmSize: '4 CPU - 16GiB RAM',
            hours: baseAdded,
            pool: 'Base Pool, Autoscaled',
          },
        ]
      : []),
    {
      machineType: 'Memory Intensive',
      vmSize: '4 CPU - 32GiB RAM',
      hours: sidecar,
      pool: 'Additional Pool 1',
    },
    ...(sidecarAdded > 0
      ? [
          {
            machineType: 'Memory Intensive',
            vmSize: '4 CPU - 32GiB RAM',
            hours: sidecarAdded,
            pool: 'Additional Pool 1, Autoscaled',
          },
        ]
      : []),
  ],
  storage: { standard: 2 * storageHours, snapshot: 2 * storageHours },
  chargedCU,
});

export const EXAMPLES: ExplainExample[] = [
  // ---- Bills ----
  {
    id: 'bill-matches',
    group: 'bill',
    title: 'Bill That Matches Its Charge',
    exercises:
      'A month with an autoscaled pool and runtime labels. The charge matches the estimate at 0.95 EUR per CU.',
    usage: prodEu10,
    charge: 'matches',
  },
  {
    id: 'bill-differs',
    group: 'bill',
    title: 'Bill Charged More Than It Adds Up To',
    exercises:
      'The same month charged 1,700 CU: the warning strip, the charged amount and the cost at calculator rates.',
    usage: { ...prodEu10, chargedCU: 1700 },
    charge: 'differs',
  },
  {
    id: 'bill-bare',
    group: 'bill',
    title: 'Bill Without Charge or Labels',
    exercises:
      'Only the metered quantities: no runtime name, no pool labels, no rate and no charged total to compare with.',
    usage: {
      v: 1,
      period: october,
      nodes: [
        {
          machineType: 'General Purpose',
          vmSize: '4 CPU - 16GiB RAM',
          hours: 2232,
        },
      ],
      storage: { standard: 744 },
    },
    charge: 'none',
  },
  {
    id: 'bill-unit-price',
    group: 'bill',
    title: 'Bill at 0.80 EUR per CU',
    exercises:
      'The price per CU converts the metered usage of a small runtime to euros.',
    usage: devUs10(0.8),
    charge: 'matches',
  },
  {
    id: 'bill-default-price',
    group: 'bill',
    title: 'Bill at 1.00 EUR per CU',
    exercises: 'The same runtime with an explicit price of 1.00 EUR per CU.',
    usage: devUs10(1),
    charge: 'matches',
  },
  {
    id: 'bill-every-charge',
    group: 'bill',
    title: 'Bill with Every Kind of Charge',
    exercises:
      'Three pools, two of them autoscaled, volumes, NFS, snapshots, extra node disk and Redis: every group of charges and a busy cost flow.',
    usage: {
      v: 1,
      runtime: {
        name: 'analytics-eu10',
        id: '5e0d7c2b-91a4-4c3e-8f6d-0b7a2e9c4f13',
        subaccount: 'data-platform',
        region: 'eu10',
      },
      period: october,
      rate: 0.9,
      nodes: [
        {
          machineType: 'General Purpose',
          vmSize: '8 CPU - 32GiB RAM',
          hours: 2232,
          pool: 'Base Pool',
        },
        {
          machineType: 'General Purpose',
          vmSize: '8 CPU - 32GiB RAM',
          hours: 412,
          pool: 'Base Pool, Autoscaled',
        },
        {
          machineType: 'Compute Optimized',
          vmSize: '16 CPU - 32GiB RAM',
          hours: 1488,
          pool: 'batch',
        },
        {
          machineType: 'Compute Optimized',
          vmSize: '16 CPU - 32GiB RAM',
          hours: 96,
          pool: 'batch, Autoscaled',
        },
        {
          machineType: 'Memory Intensive',
          vmSize: '8 CPU - 64GiB RAM',
          hours: 744,
          pool: 'hana-sidecar',
        },
      ],
      storage: { standard: 2976, nfs: 744, snapshot: 1488, nodeDisk: 2644 },
      redis: [{ tier: 'Standard2', hours: 744 }],
      chargedCU: 6649.82,
    },
    charge: 'matches',
  },
  {
    id: 'bill-tiny',
    group: 'bill',
    title: 'Tiny Bill',
    exercises:
      'One pool and nothing else, a single charge line: no cost flow, and storage and services named as not charged.',
    usage: {
      v: 1,
      runtime: { name: 'sandbox' },
      period: october,
      nodes: [
        {
          machineType: 'General Purpose',
          vmSize: '2 CPU - 8GiB RAM',
          hours: 2232,
          pool: 'Base Pool',
        },
      ],
      chargedCU: 803.52,
    },
    charge: 'matches',
  },
  {
    id: 'bill-partial-month',
    group: 'bill',
    title: 'Partial Month',
    exercises:
      'A runtime created on 16 November: a 15-day period, 360 hours, and averages over those hours only.',
    usage: {
      v: 1,
      runtime: { name: 'pilot-ap10', region: 'ap10' },
      period: { start: '2026-11-16', end: '2026-11-30' },
      nodes: [
        {
          machineType: 'General Purpose',
          vmSize: '4 CPU - 16GiB RAM',
          hours: 1080,
          pool: 'Base Pool',
        },
      ],
      storage: { standard: 360 },
      chargedCU: 525.6,
    },
    charge: 'matches',
  },
  {
    id: 'bill-one-day',
    group: 'bill',
    title: 'One-Day Bill',
    exercises:
      'A period that starts and ends on the same day: the period as one date and 24 hours.',
    usage: {
      v: 1,
      runtime: { name: 'load-test' },
      period: { start: '2026-12-01', end: '2026-12-01' },
      nodes: [
        {
          machineType: 'General Purpose',
          vmSize: '4 CPU - 16GiB RAM',
          hours: 72,
          pool: 'Base Pool',
        },
      ],
      chargedCU: 34.56,
    },
    charge: 'matches',
  },

  // ---- Bills with Configuration ----
  {
    id: 'bill-two-caches',
    group: 'bill',
    title: 'Bill with Two Redis Caches',
    exercises:
      'One cache all month and a second one from the 17th: a line per cache, numbered, each priced by its tier and hours.',
    usage: {
      v: 1,
      runtime: { name: 'shop-eu20', region: 'eu20' },
      period: october,
      nodes: [
        {
          machineType: 'General Purpose',
          vmSize: '4 CPU - 16GiB RAM',
          hours: 2232,
          pool: 'Base Pool',
        },
      ],
      storage: { standard: 2232 },
      redis: [
        { tier: 'Standard1', hours: 744 },
        { tier: 'Standard2', hours: 360 },
      ],
      // 1071.36 nodes + 44.64 volumes + 84.63 + 81.90 Redis
      chargedCU: 1282.53,
    },
    charge: 'matches',
  },
  {
    id: 'pair-at-minimum',
    group: 'pair',
    title: 'Bill at the Configured Minimum',
    exercises:
      'November with every pool at its minimum all month: the bill equals the lower end of the configuration’s range.',
    usage: scalingBill(2160, 0, 720, 0, 720, 1440),
    config: scalingCluster,
    charge: 'matches',
    range: 'at-minimum',
  },
  {
    id: 'pair-near-maximum',
    group: 'pair',
    title: 'Bill Near the Configured Maximum',
    exercises:
      'A busy November: the autoscalers added most of what they may, and the bill comes to 94 % of the upper end.',
    usage: scalingBill(2160, 1900, 720, 1300, 720, 2976),
    config: scalingCluster,
    charge: 'matches',
    range: 'near-maximum',
  },
  {
    id: 'pair-below-minimum',
    group: 'pair',
    title: 'Bill Below the Configured Minimum',
    exercises:
      'The cluster was created on 16 November, so the month’s bill is half the minimum: outside the range, and not an error.',
    usage: scalingBill(1080, 0, 360, 0, 360, 720),
    config: scalingCluster,
    charge: 'matches',
    range: 'below-minimum',
  },

  // ---- Estimates ----
  {
    id: 'estimate-default',
    group: 'estimate',
    title: 'Default Cluster',
    exercises:
      'One autoscaling base pool for a month at the default price per CU.',
    config: DEFAULT_SNAPSHOT,
  },
  {
    id: 'estimate-scaling',
    group: 'estimate',
    title: 'Two Scaling Pools with Storage and Redis Caches',
    exercises:
      'Both pools autoscale under load, with extra node disk, two volumes, NFS, two snapshots, two Redis caches and 0.85 EUR per CU.',
    config: {
      v: 3,
      pools: [
        {
          machineType: 'General Purpose',
          vmSize: '4 CPU - 16GiB RAM',
          autoscaling: true,
          nodes: 3,
          maxNodes: 8,
          extraVolumeGib: 32,
          loadPercent: 25,
        },
        {
          machineType: 'Compute Optimized',
          vmSize: '8 CPU - 16GiB RAM',
          autoscaling: true,
          haZones: false,
          nodes: 2,
          maxNodes: 6,
          extraVolumeGib: 0,
          loadPercent: 15,
        },
      ],
      // Two volumes (4 + 3 blocks), one share, two snapshots.
      storage: { volumes: [128, 96], shares: [64], snapshots: [64, 64] },
      redis: ['Standard1', 'Standard2'],
      hoursPerMonth: 720,
      conversionRate: 0.85,
    },
  },
  {
    id: 'estimate-fixed',
    group: 'estimate',
    title: 'Fixed-Size Cluster',
    exercises:
      'Four nodes that never scale: the note on a fixed size instead of a cost range.',
    config: {
      v: 3,
      pools: [
        {
          machineType: 'General Purpose',
          vmSize: '8 CPU - 32GiB RAM',
          autoscaling: false,
          nodes: 4,
          maxNodes: 4,
          extraVolumeGib: 0,
          loadPercent: 0,
        },
      ],
      storage: { volumes: [32], shares: [], snapshots: [] },
      redis: [],
      hoursPerMonth: 720,
      conversionRate: 1,
    },
  },
  {
    id: 'estimate-short-hours',
    group: 'estimate',
    title: 'Shortened Running Hours',
    exercises:
      'A cluster that runs 160 hours a month, office hours only: every figure is per 160 h instead of per month.',
    config: { ...DEFAULT_SNAPSHOT, hoursPerMonth: 160 },
  },

  // ---- Refused Links ----
  {
    id: 'estimate-many-items',
    group: 'estimate',
    title: 'Every Volume Is Billed on Its Own',
    exercises:
      'Four volumes, two shares, three snapshots and three Redis caches: each item rounds up to blocks on its own, so 172 GiB of volumes bill 8 blocks, not 6.',
    config: {
      v: 3,
      pools: [
        {
          machineType: 'General Purpose',
          vmSize: '4 CPU - 16GiB RAM',
          autoscaling: false,
          nodes: 3,
          maxNodes: 3,
          extraVolumeGib: 0,
          loadPercent: 0,
        },
      ],
      // Volumes 1 + 1 + 2 + 4 blocks, shares 1 + 7, snapshots 1 + 1 + 1.
      storage: {
        volumes: [16, 16, 40, 100],
        shares: [10, 200],
        snapshots: [8, 8, 8],
      },
      redis: ['Standard1', 'Standard1', 'Premium1'],
      hoursPerMonth: 720,
      conversionRate: 1,
    },
  },
  {
    id: 'estimate-daily-snapshots',
    group: 'estimate',
    title: 'A Week of Daily Snapshots',
    exercises:
      'One volume with seven retained snapshots: more items than a formula lists one by one, so it gives their total blocks.',
    config: {
      v: 3,
      pools: [
        {
          machineType: 'General Purpose',
          vmSize: '2 CPU - 8GiB RAM',
          autoscaling: true,
          nodes: 3,
          maxNodes: 6,
          extraVolumeGib: 0,
          loadPercent: 10,
        },
      ],
      storage: {
        volumes: [64],
        shares: [],
        snapshots: [64, 64, 64, 64, 64, 64, 64],
      },
      redis: [],
      hoursPerMonth: 720,
      conversionRate: 1,
    },
  },
  {
    id: 'estimate-version-1',
    group: 'estimate',
    title: 'Link from Before Item Lists',
    exercises:
      'A version 1 configuration with one total per storage kind and one Redis tier: read as one item each, at the same price, and written back as version 3.',
    // standardGib included the cluster's own free 32 GiB.
    sends: {
      pools: [
        {
          machineType: 'General Purpose',
          vmSize: '4 CPU - 16GiB RAM',
          autoscaling: false,
          nodes: 3,
          maxNodes: 3,
          extraVolumeGib: 0,
          loadPercent: 0,
        },
      ],
      storage: { standardGib: 160, nfsGib: 64, snapshotGib: 0 },
      redisTier: 'Standard1',
      hoursPerMonth: 720,
      conversionRate: 1,
    },
    config: {
      v: 3,
      pools: [
        {
          machineType: 'General Purpose',
          vmSize: '4 CPU - 16GiB RAM',
          autoscaling: false,
          nodes: 3,
          maxNodes: 3,
          extraVolumeGib: 0,
          loadPercent: 0,
        },
      ],
      storage: { volumes: [128], shares: [64], snapshots: [] },
      redis: ['Standard1'],
      hoursPerMonth: 720,
      conversionRate: 1,
    },
  },
  {
    id: 'edit-local-disks',
    group: 'edit',
    title: 'Six Volumes on Three Fixed Nodes',
    exercises:
      'Open Architecture to see two volumes per node. Remove three volumes and each node keeps one. The local disks stay the same size.',
    config: {
      ...DEFAULT_SNAPSHOT,
      pools: [
        {
          ...DEFAULT_SNAPSHOT.pools[0],
          autoscaling: false,
          nodes: 3,
          maxNodes: 3,
          extraVolumeGib: 32,
        },
      ],
      storage: { volumes: [32, 32, 32, 64, 64, 64], shares: [], snapshots: [] },
    },
  },
  {
    id: 'edit-shared-resources',
    group: 'edit',
    title: 'Mixed Pools with Shared Storage',
    exercises:
      'Open Architecture to see a fixed base pool and larger nodes that scale from two to six. Both pools can use the same NFS share and Redis cache. Use Availability Zones in Additional Pool 1 to compare the cost of three zones.',
    config: {
      ...DEFAULT_SNAPSHOT,
      pools: [
        {
          ...DEFAULT_SNAPSHOT.pools[0],
          autoscaling: false,
          nodes: 3,
          maxNodes: 3,
        },
        {
          machineType: 'Memory Intensive',
          vmSize: '16 CPU - 128GiB RAM',
          autoscaling: true,
          haZones: false,
          nodes: 2,
          maxNodes: 6,
          extraVolumeGib: 64,
          loadPercent: 20,
        },
      ],
      storage: {
        volumes: [64, 128, 64, 128, 64],
        shares: [256],
        snapshots: [128],
      },
      redis: ['Standard1'],
    },
  },
  {
    id: 'edit-shop',
    group: 'edit',
    title: 'Online Shop with a Volume per Service',
    exercises:
      'Three services with a database volume each, a shared media store, nightly snapshots and a session cache: change a size, add or remove a row.',
    config: {
      v: 3,
      pools: [
        {
          machineType: 'General Purpose',
          vmSize: '4 CPU - 16GiB RAM',
          autoscaling: true,
          nodes: 3,
          maxNodes: 6,
          extraVolumeGib: 0,
          loadPercent: 12,
        },
      ],
      storage: {
        volumes: [20, 20, 50],
        shares: [100],
        snapshots: [20, 20, 50],
      },
      redis: ['Standard1'],
      hoursPerMonth: 720,
      conversionRate: 1,
    },
  },
  {
    id: 'edit-data-platform',
    group: 'edit',
    title: 'Data Platform with Several of Everything',
    exercises:
      'Two pools, six volumes, two shares, four snapshots and two Redis caches: numbered rows, card subtotals and the Storage Total split.',
    config: {
      v: 3,
      pools: [
        {
          machineType: 'General Purpose',
          vmSize: '8 CPU - 32GiB RAM',
          autoscaling: true,
          nodes: 3,
          maxNodes: 10,
          extraVolumeGib: 32,
          loadPercent: 25,
        },
        {
          machineType: 'Memory Intensive',
          vmSize: '8 CPU - 64GiB RAM',
          autoscaling: false,
          haZones: false,
          nodes: 2,
          maxNodes: 2,
          extraVolumeGib: 64,
          loadPercent: 0,
        },
      ],
      storage: {
        volumes: [256, 256, 128, 64, 33, 1],
        shares: [500, 200],
        snapshots: [256, 256, 128, 64],
      },
      redis: ['Standard2', 'Premium1'],
      hoursPerMonth: 720,
      conversionRate: 0.9,
    },
  },
  {
    id: 'edit-item-limit',
    group: 'edit',
    title: 'One Volume Below the Limit',
    exercises:
      'Nineteen volumes of 8 GiB: Add Volume adds the twentieth, then turns off and says why.',
    config: {
      v: 3,
      pools: [
        {
          machineType: 'General Purpose',
          vmSize: '2 CPU - 8GiB RAM',
          autoscaling: false,
          nodes: 3,
          maxNodes: 3,
          extraVolumeGib: 0,
          loadPercent: 0,
        },
      ],
      storage: {
        volumes: Array(19).fill(8),
        shares: [],
        snapshots: [],
      },
      redis: [],
      hoursPerMonth: 720,
      conversionRate: 1,
    },
  },
  {
    id: 'refused-cut-short',
    group: 'refused',
    title: 'Link Cut Short',
    exercises:
      'A statement that ends in the middle, as a mail client that wraps long links leaves it: it cannot be decoded.',
    usageText:
      '{"v":1,"runtime":{"name":"prod-eu10"},"period":{"start":"2026-10-01","end":"2026-10-31"},"nodes":[{"machineType":"General Purpose","vmSi',
    problem: 'invalid',
    details: ['The usage statement is not base64url-encoded JSON.'],
  },
  {
    id: 'refused-vm-size',
    group: 'refused',
    title: 'Unknown VM Size',
    exercises:
      'A size this calculator does not price: refused, never replaced by a similar one.',
    usage: {
      ...prodEu10,
      nodes: [
        {
          machineType: 'General Purpose',
          vmSize: '4 CPU - 12GiB RAM',
          hours: 2232,
          pool: 'Base Pool',
        },
      ],
      chargedCU: undefined,
    },
    problem: 'invalid',
    details: ['Unknown VM size "4 CPU - 12GiB RAM" for General Purpose.'],
  },
  {
    id: 'refused-negative',
    group: 'refused',
    title: 'Negative Quantity',
    exercises:
      'A correction sent as negative node-hours: refused, never set to zero.',
    usage: {
      ...prodEu10,
      nodes: [
        {
          machineType: 'General Purpose',
          vmSize: '4 CPU - 16GiB RAM',
          hours: -48,
          pool: 'Base Pool, Correction',
        },
      ],
      chargedCU: undefined,
    },
    problem: 'invalid',
    details: ['nodes[0].hours must be a number of hours, 0 or more.'],
  },
  {
    id: 'refused-backwards',
    group: 'refused',
    title: 'Period That Ends Before It Starts',
    exercises: 'Start and end swapped: refused, never swapped back.',
    usage: { ...prodEu10, period: { start: '2026-10-31', end: '2026-10-01' } },
    problem: 'invalid',
    details: ['The period ends before it starts.'],
  },
  {
    id: 'refused-rate',
    group: 'refused',
    title: 'Rate Out of Range',
    exercises:
      'A rate of 95, a percentage sent where EUR per CU belongs: refused, never divided by 100.',
    usage: { ...prodEu10, rate: 95 },
    problem: 'invalid',
    details: ['The rate must be more than 0 and at most 10 per CU.'],
  },
  {
    id: 'refused-version',
    group: 'refused',
    title: 'Newer Statement Version',
    exercises:
      'A statement of version 2: the page says the link was made for a newer version.',
    usage: { ...prodEu10, v: 2 },
    problem: 'unsupported',
    details: [
      'Statement version 2 is not supported; this page reads version 1.',
    ],
  },
  {
    id: 'refused-config',
    group: 'refused',
    title: 'Unreadable Configuration',
    exercises:
      'An estimate link whose configuration is not JSON: no default cluster is shown in its place.',
    configText: 'pools=3x4CPU',
    problem: 'invalid',
    details: [CONFIG_UNREADABLE],
  },
  {
    id: 'refused-missing',
    group: 'refused',
    title: 'Nothing to Explain',
    exercises:
      'An Explain link with neither a statement nor a configuration in it.',
    problem: 'missing',
    details: [],
  },
];

export const exampleById = (id: string) =>
  EXAMPLES.find((example) => example.id === id);

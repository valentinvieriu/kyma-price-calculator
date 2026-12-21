import type { MachineSetup } from './machineSetupState';

// SAP's Region and Machine Type tables, including the narrower lists for
// additional pools. See docs/provisioning.md for sources and plan exceptions.
export const PROVISIONING_PLANS = [
  {
    value: 'aws',
    label: 'Amazon Web Services (aws)',
    regions: [
      'eu-central-1',
      'eu-west-2',
      'eu-south-1',
      'ca-central-1',
      'sa-east-1',
      'us-east-1',
      'us-west-2',
      'ap-northeast-1',
      'ap-northeast-2',
      'ap-south-1',
      'ap-southeast-1',
      'ap-southeast-2',
    ],
  },
  {
    value: 'azure',
    label: 'Microsoft Azure (azure)',
    regions: [
      'westeurope',
      'northeurope',
      'germanywestcentral',
      'uksouth',
      'switzerlandnorth',
      'eastus',
      'centralus',
      'westus2',
      'canadacentral',
      'brazilsouth',
      'japaneast',
      'southeastasia',
      'australiaeast',
      'chinanorth3',
    ],
  },
  {
    value: 'gcp',
    label: 'Google Cloud (gcp)',
    regions: [
      'europe-west3',
      'europe-west4',
      'us-central1',
      'us-west1',
      'us-east4',
      'southamerica-east1',
      'asia-south1',
      'asia-southeast1',
      'asia-northeast1',
      'asia-northeast2',
      'australia-southeast1',
      'me-central2',
      'me-west1',
    ],
  },
  {
    value: 'alicloud',
    label: 'Alibaba Cloud (alicloud)',
    regions: ['cn-shanghai'],
  },
  {
    value: 'sap-converged-cloud',
    label: 'SAP Cloud Infrastructure',
    regions: [
      'eu-de-1',
      'eu-de-2',
      'na-us-1',
      'na-us-2',
      'ap-au-1',
      'ap-jp-1',
      'ap-ae-1',
    ],
  },
] as const;

export interface ProvisioningTarget {
  plan: (typeof PROVISIONING_PLANS)[number]['value'];
  region: string;
}

export const supportsExtraDisk = ({ plan, region }: ProvisioningTarget) =>
  plan !== 'alicloud' && region !== 'chinanorth3';

const awsMemoryRegions = [
  'eu-central-1',
  'eu-west-2',
  'us-east-1',
  'us-west-2',
  'ap-south-1',
  'ap-southeast-2',
];
const gcpComputeRegions = [
  'europe-west3',
  'europe-west4',
  'us-central1',
  'us-west1',
  'us-east4',
  'asia-southeast1',
  'asia-south1',
];

const sizes = new Map([
  [2, 'large'],
  [4, 'xlarge'],
  [8, '2xlarge'],
  [16, '4xlarge'],
  [32, '8xlarge'],
  [48, '12xlarge'],
  [64, '16xlarge'],
]);

// Never round up to a different machine. The copied cluster must still
// describe the VM that was sized and priced.
export function provisioningMachine(
  { machineType, VMSize: { vcpus, memoryGib } }: MachineSetup,
  { plan, region }: ProvisioningTarget,
) {
  const size = sizes.get(vcpus);
  if (!size) return;
  switch (machineType.value) {
    case 'General Purpose':
      if (memoryGib !== 4 * vcpus) return;
      switch (plan) {
        case 'aws':
          return `mi.${size}`;
        case 'azure':
          return `Standard_D${vcpus}s`;
        case 'gcp':
          return `n2-standard-${vcpus}`;
        case 'alicloud':
          return `ecs.g9i.${size}`;
        case 'sap-converged-cloud':
          return vcpus === 48 ? undefined : `g_c${vcpus}_m${memoryGib}`;
      }
      break;
    case 'Compute Optimized':
      if (memoryGib !== 2 * vcpus) return;
      if (plan === 'aws') return `c7i.${size}`;
      if (plan === 'azure') return `Standard_F${vcpus}s_v2`;
      if (plan === 'gcp' && vcpus <= 32 && gcpComputeRegions.includes(region))
        return `c2d-highcpu-${vcpus}`;
      break;
    case 'Memory Intensive':
      if (
        memoryGib === 8 * vcpus &&
        plan === 'aws' &&
        awsMemoryRegions.includes(region)
      )
        return `ri.${size}`;
  }
}

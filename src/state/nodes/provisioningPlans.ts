import machineCatalog from './machineCatalog.json';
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

// SAP's additional machine table flags C7i in Milan. The availability
// guide does not confirm three zones on SAP Cloud Infrastructure.
export function zoneSupport(
  machine: MachineSetup,
  target: ProvisioningTarget | null,
) {
  if (!target) return 'unspecified';
  if (!provisioningMachine(machine, target)) return 'no-match';
  if (
    target.region === 'eu-south-1' &&
    machine.machineType.value === 'Compute Optimized'
  )
    return 'single';
  return target.plan === 'sap-converged-cloud' ? 'unconfirmed' : 'three';
}

interface MachineName {
  name: string;
  resolvedName?: string;
}

interface Hardware {
  series: string;
  architecture: string;
  processor?: string;
  models?: string[];
  source: string;
}

interface MachineSeries extends Hardware {
  family: string;
  memoryPerVcpu: number;
  regions?: string[];
  sizes: Partial<Record<number, MachineName>>;
}

const catalog: Record<ProvisioningTarget['plan'], MachineSeries[]> =
  machineCatalog;

// Keep the picker and JSON on the same mapping. SAP accepts the Kyma name
// even when it changes the backing instance type during maintenance.
export function provisioningMachine(
  {
    machineType,
    VMSize: { vcpus, memoryGib },
  }: Pick<MachineSetup, 'machineType' | 'VMSize'>,
  { plan, region }: ProvisioningTarget,
): (MachineName & Hardware) | undefined {
  for (const { family, memoryPerVcpu, regions, sizes, ...hardware } of catalog[
    plan
  ]) {
    const size = sizes[vcpus];
    if (
      size &&
      machineType.value === family &&
      memoryGib === memoryPerVcpu * vcpus &&
      (!regions || regions.includes(region))
    )
      return { ...size, ...hardware };
  }
}

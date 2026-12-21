import type { KymaModules } from '../../calculatorFunctions/sizing/planCluster';
import config from '../../config.json';
import { formatNumber } from '../../utils/format';
import { poolName } from '../breakdown/costLines';
import { extraDiskError, type MachineSetup } from './machineSetupState';
import { nodeLimitWarning } from './nodeLimits';
import {
  PROVISIONING_PLANS,
  provisioningMachine,
  supportsExtraDisk,
  type ProvisioningTarget,
} from './provisioningPlans';

interface PoolParameters {
  machineType: string;
  autoScalerMin: number;
  autoScalerMax: number;
  additionalVolumeSizeGi?: number;
}

interface WorkerPool extends PoolParameters {
  name: string;
  haZones: boolean;
}

// SAP Help, Provisioning and Updating Parameters → OpenID Connect.
// List entries do not inherit missing claims or prefixes from the broker.
const DEFAULT_OIDC = {
  list: [
    {
      clientID: '12b13a26-d993-4d0c-aa08-5f5852bbdff6',
      groupsClaim: 'groups',
      issuerURL: 'https://kyma.accounts.ondemand.com',
      groupsPrefix: '-',
      signingAlgs: ['RS256'],
      usernameClaim: 'sub',
      usernamePrefix: '-',
      requiredClaims: [],
      encodedJwksArray: '',
    },
  ],
} as const;

export interface ProvisionParameters extends PoolParameters {
  name: string;
  region: string;
  oidc: typeof DEFAULT_OIDC;
  additionalWorkerNodePools?: WorkerPool[];
  modules?: { list: { name: string }[] };
}

type Result<T> = { ok: true; parameters: T } | { ok: false; error: string };

export const clusterNameError = (name: string) =>
  /^[a-zA-Z0-9-]{1,64}$/.test(name)
    ? undefined
    : 'Use 1 to 64 letters (A–Z, a–z), digits or hyphens for the cluster name.';

function poolSettings(
  machine: MachineSetup,
  index: number,
  target: ProvisioningTarget,
): Result<PoolParameters> {
  const { plan, region } = target;
  const provider = PROVISIONING_PLANS.find((item) => item.value === plan);
  if (!provider?.regions.some((key) => key === region))
    return { ok: false, error: 'Choose a region available for this plan.' };

  const base = index === 0;
  const fail = (reason: string) => ({
    ok: false as const,
    error: `${poolName(index)} — ${reason}`,
  });
  if (base && machine.machineType.value !== 'General Purpose')
    return fail('Choose a General Purpose machine for the base pool.');
  const machineType = provisioningMachine(machine, target)?.name;
  if (!machineType)
    return fail(
      `No matching ${machine.machineType.value} machine with ${formatNumber(machine.VMSize.vcpus)} vCPU is listed for ${plan} in ${region}. Choose another plan, region or machine.`,
    );

  const {
    minAutoscaler: autoScalerMin,
    maxAutoscaler: autoScalerMax,
    additionalVolumeGib,
  } = machine;
  const { AutoScalerMin, AutoScalerMax } = config.nodeConfig;
  const minimum = base ? AutoScalerMin.Min : AutoScalerMin.MinWorkerNodes;
  if (
    !Number.isInteger(autoScalerMin) ||
    !Number.isInteger(autoScalerMax) ||
    autoScalerMin < minimum ||
    autoScalerMax < autoScalerMin ||
    autoScalerMax > AutoScalerMax.Max
  )
    return fail(
      `Choose a node range between ${formatNumber(minimum)} and ${formatNumber(AutoScalerMax.Max)}.`,
    );

  const diskError = extraDiskError(additionalVolumeGib);
  if (diskError) return fail(diskError);
  if (additionalVolumeGib > 0 && !supportsExtraDisk(target))
    return fail(
      `Extra disk is unavailable in ${region}. Set Extra Disk to 0 GiB or choose another target.`,
    );

  const parameters = {
    machineType,
    autoScalerMin,
    autoScalerMax,
    ...(additionalVolumeGib > 0 && {
      additionalVolumeSizeGi: additionalVolumeGib,
    }),
  };
  return { ok: true, parameters };
}

export function workerParameters(
  machine: MachineSetup,
  index: number,
  target: ProvisioningTarget,
): Result<WorkerPool> {
  const pool = poolSettings(machine, index, target);
  if (!pool.ok) return pool;

  // Milan has fewer than three zones for compute-intensive machines.
  const singleZone =
    target.region === 'eu-south-1' &&
    machine.machineType.value === 'Compute Optimized';
  return {
    ok: true,
    parameters: {
      name: `worker-${index}`,
      haZones: machine.minAutoscaler >= 3 && !singleZone,
      ...pool.parameters,
    },
  };
}

export const baseParameters = (
  machine: MachineSetup,
  target: ProvisioningTarget,
) => poolSettings(machine, 0, target);

// For creation only. On update the lists can replace existing workers and OIDC providers.
export function provisionParameters(
  machines: MachineSetup[],
  target: ProvisioningTarget & { name: string; modules?: KymaModules },
): Result<ProvisionParameters> {
  const { name, region, modules } = target;
  const error = clusterNameError(name);
  if (error) return { ok: false, error };
  if (!machines.length) return { ok: false, error: 'Add a base pool.' };
  const warning = nodeLimitWarning(machines);
  if (warning?.design === 'Critical') return { ok: false, error: warning.text };

  const base = baseParameters(machines[0], target);
  if (!base.ok) return base;
  const workers: WorkerPool[] = [];
  for (let index = 1; index < machines.length; index++) {
    const result = workerParameters(machines[index], index, target);
    if (!result.ok) return result;
    workers.push(result.parameters);
  }
  return {
    ok: true,
    parameters: {
      name,
      region,
      ...base.parameters,
      ...(workers.length > 0 && { additionalWorkerNodePools: workers }),
      ...(modules === 'minimal' && {
        modules: { list: [{ name: 'btp-operator' }] },
      }),
      oidc: DEFAULT_OIDC,
    },
  };
}

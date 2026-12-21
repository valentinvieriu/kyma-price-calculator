import type { MachineSetup } from './machineSetupState';
import {
  zoneSupport,
  supportsExtraDisk,
  type ProvisioningTarget,
} from './provisioningPlans';
import { poolName } from '../breakdown/costLines';
import type { StorageItems } from '../storage/storageItems';

export const availabilityTopics = [
  { value: 'estimate', label: 'This estimate' },
  { value: 'nfs', label: 'Shared file storage (NFS)' },
  { value: 'snapshot', label: 'Volume snapshots' },
  { value: 'waf', label: 'WAF · Planned rollout' },
] as const;
export type AvailabilityTopic = (typeof availabilityTopics)[number]['value'];

// Provider-level coverage only. NFS and snapshots are configured outside
// the cluster JSON. WAF is a planning scenario, not an available service.
export const supportsNfs = ({ plan }: ProvisioningTarget) =>
  plan === 'aws' || plan === 'gcp';
export const supportsSnapshots = (target: ProvisioningTarget) =>
  supportsNfs(target) || target.plan === 'azure';

export function availability(
  target: ProvisioningTarget,
  topic: AvailabilityTopic,
  machines: MachineSetup[],
  storage: Pick<StorageItems, 'nfs' | 'snapshot'>,
) {
  const issues: string[] = [];
  machines.forEach((machine, index) => {
    const support = zoneSupport(machine, target);
    if (support === 'no-match')
      issues.push(`${poolName(index)} has no matching machine`);
    else if (index && machine.haZones && support === 'single')
      issues.push(`${poolName(index)} needs three zones`);
    else if (index && machine.haZones && support === 'unconfirmed')
      issues.push(`${poolName(index)} three-zone support unconfirmed`);
    if (machine.additionalVolumeGib && !supportsExtraDisk(target))
      issues.push(`${poolName(index)} needs extra disk`);
  });
  // Keep the map focused on the service, but surface any pool conflicts
  // before the user applies that location to the entire cluster.
  const withPools = (status: string) => [status, ...issues].join(' · ');
  if (topic === 'waf')
    return {
      matches: false,
      planned: target.plan === 'aws',
      text: withPools(
        target.plan === 'aws'
          ? 'Planned first on AWS'
          : 'Outside the first rollout',
      ),
    };
  if (topic === 'nfs')
    return {
      matches: supportsNfs(target),
      planned: false,
      text: withPools(
        supportsNfs(target) ? 'NFS via Cloud Manager' : 'NFS unavailable',
      ),
    };
  if (topic === 'snapshot')
    return {
      matches: supportsSnapshots(target),
      planned: false,
      text: withPools(
        supportsSnapshots(target)
          ? 'Snapshots supported'
          : 'Snapshots unavailable',
      ),
    };
  if (storage.nfs.length && !supportsNfs(target))
    issues.push('NFS unavailable');
  if (storage.snapshot.length && !supportsSnapshots(target))
    issues.push('Snapshots unavailable');
  return {
    matches: issues.length === 0,
    planned: false,
    text: issues.join(' · ') || 'Matches this estimate',
  };
}

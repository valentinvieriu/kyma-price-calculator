import { atom } from 'jotai';
import {
  guidedAnswersAtom,
  guidedInSyncAtom,
} from '../../modes/simple/guidedState';
import {
  PROVISIONING_PLANS,
  type ProvisioningTarget,
} from './provisioningPlans';

type Plan = ProvisioningTarget['plan'];
export const cloudProviderAtom = atom<Plan | null>(null);
// Comparing providers should preserve the last region for each without
// putting an export setting in the price or a shared estimate.
const regionsAtom = atom<Partial<Record<Plan, string>>>({});

export const provisioningTargetAtom = atom((get): ProvisioningTarget | null => {
  const plan = get(cloudProviderAtom);
  const provider = PROVISIONING_PLANS.find((item) => item.value === plan);
  if (!plan || !provider) return null;
  return { plan, region: get(regionsAtom)[plan] ?? provider.regions[0] };
});

export const setClusterRegionAtom = atom(null, (get, set, region: string) => {
  const plan = get(cloudProviderAtom);
  if (plan) set(regionsAtom, (regions) => ({ ...regions, [plan]: region }));
});

// Guided answers can still be present after an Advanced edit. Only use
// their module choice while they describe the current cluster.
export const guidedModulesAtom = atom((get) =>
  get(guidedInSyncAtom) ? get(guidedAnswersAtom)?.modules : undefined,
);

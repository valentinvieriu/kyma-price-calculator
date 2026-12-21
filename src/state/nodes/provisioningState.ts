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
const currentTargetAtom = atom<ProvisioningTarget | null>(null);
// Comparing providers should preserve the last region for each without
// putting an export setting in the price or a shared estimate.
export const regionsAtom = atom<Partial<Record<Plan, string>>>({});

export const provisioningTargetAtom = atom(
  (get) => get(currentTargetAtom),
  (_get, set, target: ProvisioningTarget | null) => {
    if (target) {
      const { plan, region } = target;
      if (
        !PROVISIONING_PLANS.some(
          (p) => p.value === plan && p.regions.some((code) => code === region),
        )
      )
        return;
      set(regionsAtom, (regions) => ({ ...regions, [plan]: region }));
    }
    set(currentTargetAtom, target);
  },
);

// Guided answers can still be present after an Advanced edit. Only use
// their module choice while they describe the current cluster.
export const guidedModulesAtom = atom((get) =>
  get(guidedInSyncAtom) ? get(guidedAnswersAtom)?.modules : undefined,
);

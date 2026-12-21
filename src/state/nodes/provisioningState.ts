import { atom } from 'jotai';
import {
  guidedAnswersAtom,
  guidedInSyncAtom,
} from '../../modes/simple/guidedState';
import {
  PROVISIONING_PLANS,
  type ProvisioningTarget,
} from './provisioningPlans';

// The pool menu and cluster preview need the same target. It stays in this
// tab's memory and has no effect on the estimate or its link.
const initialPlan = PROVISIONING_PLANS[0];
export const provisioningTargetAtom = atom<ProvisioningTarget>({
  plan: initialPlan.value,
  region: initialPlan.regions[0],
});

// Guided answers can still be present after an Advanced edit. Only use
// their module choice while they describe the current cluster.
export const guidedModulesAtom = atom((get) =>
  get(guidedInSyncAtom) ? get(guidedAnswersAtom)?.modules : undefined,
);

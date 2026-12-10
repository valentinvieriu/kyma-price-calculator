import { atom } from 'jotai';
import config from '../../config.json';
import { machineSetupsAtom } from '../costState';
import { MachineSetup } from './machineSetupState';

export interface NodeLimitWarning {
  design: 'Critical' | 'Information';
  text: string;
}

// Compares the pools' combined node counts with the cluster limit. Over the
// limit at the minimum is an error; only reachable at the maximum is a hint.
export function nodeLimitWarning(
  machines: Pick<MachineSetup, 'minAutoscaler' | 'maxAutoscaler'>[],
  limit: number = config.nodeConfig.AutoScalerMin.Max,
): NodeLimitWarning | null {
  const totalNodes = machines.reduce((sum, m) => sum + m.minAutoscaler, 0);
  const totalMaxNodes = machines.reduce((sum, m) => sum + m.maxAutoscaler, 0);
  if (totalNodes > limit) {
    return {
      design: 'Critical',
      text: `Your pools add up to ${totalNodes} nodes, but a cluster runs at most ${limit} virtual machines across all pools.`,
    };
  }
  if (totalMaxNodes > limit) {
    return {
      design: 'Information',
      text: `Your pools may scale to ${totalMaxNodes} nodes together, but a cluster runs at most ${limit} virtual machines, so the cost at maximum cannot be reached in full.`,
    };
  }
  return null;
}

export const nodeLimitWarningAtom = atom<NodeLimitWarning | null>((get) =>
  nodeLimitWarning(get(machineSetupsAtom)),
);
nodeLimitWarningAtom.debugLabel = 'nodeLimitWarningAtom';

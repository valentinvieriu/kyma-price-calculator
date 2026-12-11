import { MachineSetup } from '../../state/nodes/machineSetupState';
import {
  allocatableGib,
  ClusterPlan,
  KYMA_APP,
  clusterBandGib,
  KymaModules,
  Machine,
  reservedGib,
} from './planCluster';

// The machines of one configured worker node pool, for the picture: what the
// system keeps and what is free. The Kyma modules and cluster services run
// spread over every machine of the base pool; additional pools carry no band
// and stay empty. The configuration has no module choice, so the default
// modules apply unless told otherwise.
// Where applications run is not known here, so nothing else is placed.
export function planForPool(
  { VMSize }: MachineSetup,
  nodes: number,
  withModules: boolean,
  modules: KymaModules = 'default',
): ClusterPlan {
  const allocatable = allocatableGib(VMSize.memoryGib, modules);
  const share = nodes > 0 ? clusterBandGib(modules) / nodes : 0;
  const modulesFit = withModules && allocatable >= share;
  const machines: Machine[] = Array.from({ length: nodes }, () =>
    modulesFit
      ? {
          usedGib: share,
          parts: [{ app: KYMA_APP, gib: share, count: 1 }],
        }
      : { usedGib: 0, parts: [] },
  );
  return {
    vmSize: VMSize,
    nodes,
    memoryGib: nodes * VMSize.memoryGib,
    vcpus: nodes * VMSize.vcpus,
    usedGib: 0,
    reservedGib: reservedGib(modules),
    allocatableGib: allocatable,
    machines,
    fits: true,
  };
}

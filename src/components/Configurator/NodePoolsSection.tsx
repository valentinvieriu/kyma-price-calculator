import { ANCHORS } from '../anchors';
import { useAtomValue, useSetAtom } from 'jotai';
import { Button, MessageStrip } from '@ui5/webcomponents-react';
import {
  additionalMachineSetupState,
  baseMachineSetupState,
} from '../../state/nodes/machineSetupState';
import {
  addPoolAtom,
  removePoolAtom,
  updatePoolAtom,
} from '../../state/nodes/poolActions';
import { nodeLimitWarningAtom } from '../../state/nodes/nodeLimits';
import { poolCostsAtom } from '../../state/costState';
import { activeScenarioCategoriesAtom } from '../../state/scenarioState';
import HelpLink from '../common/HelpLink';
import Section from '../common/Section';
import PoolPanel from './PoolPanel';
import ClusterResources from './ClusterResources';
import './NodePoolsSection.css';

export default function NodePoolsSection() {
  const setBase = useSetAtom(baseMachineSetupState);
  const additional = useAtomValue(additionalMachineSetupState);
  const [basePool, ...additionalPools] = useAtomValue(poolCostsAtom);
  const { nodeConfigCosts: subtotal } = useAtomValue(
    activeScenarioCategoriesAtom,
  );
  const warning = useAtomValue(nodeLimitWarningAtom);
  const add = useSetAtom(addPoolAtom);
  const update = useSetAtom(updatePoolAtom);
  const remove = useSetAtom(removePoolAtom);

  return (
    <Section
      id={ANCHORS.nodePools}
      title="Worker node pools"
      subtitle="Billed per node and hour by VM size. The base pool runs General Purpose machines; add a pool for other machine types."
      subtotal={subtotal}
    >
      {/* With one pool its header already shows these totals. */}
      {additional.length > 0 && <ClusterResources />}
      <PoolPanel
        id="base-pool"
        title="Base worker node pool"
        pool={basePool}
        updateMachine={setBase}
      />
      {additional.map((machine, index) => (
        <PoolPanel
          key={machine.id}
          id={`machine-setup-${index}`}
          title={`Worker node pool ${index + 1}`}
          pool={additionalPools[index]}
          updateMachine={update}
          onRemove={() => remove(machine.id)}
        />
      ))}
      {warning && (
        <MessageStrip design={warning.design} hideCloseButton>
          {warning.text}
        </MessageStrip>
      )}
      <div className="node-pools-actions">
        <Button icon="add" onClick={() => add()}>
          Add worker node pool
        </Button>
        <span className="node-pools-help">
          <HelpLink docKey="worker-node-pools" subtle>
            About worker node pools
          </HelpLink>
          <HelpLink docKey="workload-assignment" subtle>
            Assigning workloads to pools
          </HelpLink>
        </span>
      </div>
    </Section>
  );
}

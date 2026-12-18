import { ANCHORS } from '../anchors';
import { useEffect, useRef } from 'react';
import { useAtomValue, useSetAtom } from 'jotai';
import { MessageStrip } from '@ui5/webcomponents-react';
import Button from '../../ui/actions/Button';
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
import scrollToElement from '../../utils/scrollTo';
import PoolPanel from './PoolPanel';

export default function NodePoolsSection() {
  const setBase = useSetAtom(baseMachineSetupState);
  const additional = useAtomValue(additionalMachineSetupState);
  const [basePool, ...additionalPools] = useAtomValue(poolCostsAtom);
  // The subtotal follows the inspected autoscaling scenario.
  const { nodeConfigCosts: subtotal } = useAtomValue(
    activeScenarioCategoriesAtom,
  );
  const warning = useAtomValue(nodeLimitWarningAtom);
  const addPool = useSetAtom(addPoolAtom);
  const update = useSetAtom(updatePoolAtom);
  const remove = useSetAtom(removePoolAtom);

  // The pool just added: it appears below the fold, so it is brought into
  // view and its first field gets the focus once it has rendered.
  const addedId = useRef<string | null>(null);
  useEffect(() => {
    const id = addedId.current;
    if (!id) return;
    addedId.current = null;
    const index = additional.findIndex((m) => m.id === id);
    if (index < 0) return;
    const machineType = `machine-setup-${index}-machine-type`;
    scrollToElement(machineType);
    document
      .getElementById(machineType)
      ?.querySelector<HTMLElement>(
        '[data-slot="segmented-control-item"][data-checked]',
      )
      ?.focus({ preventScroll: true });
  }, [additional]);

  const add = () => {
    const id = crypto.randomUUID();
    addedId.current = id;
    addPool(id);
  };

  return (
    <Section
      id={ANCHORS.nodePools}
      title="Worker Node Pools"
      description={
        <>
          Billed per node and hour by VM size. The base pool runs General
          Purpose machines; add a pool for other machine types.{' '}
          <HelpLink docKey="worker-node-pools">
            About worker node pools
          </HelpLink>
        </>
      }
      subtotal={subtotal}
      actions={
        <Button icon="add" design="Transparent" onClick={add}>
          Add Pool
        </Button>
      }
    >
      <PoolPanel
        id="base-pool"
        title="Base Pool"
        pool={basePool}
        showCost={additional.length > 0}
        updateMachine={setBase}
      />
      {additional.map((machine, index) => (
        <PoolPanel
          key={machine.id}
          id={`machine-setup-${index}`}
          title={`Additional Pool ${index + 1}`}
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
    </Section>
  );
}

import { useEffect, useRef } from 'react';
import { useAtom, useAtomValue } from 'jotai';
import { MessageStrip, ToolbarButton } from '@ui5/webcomponents-react';
import config from '../../config.json';
import {
  additionalMachineSetupState,
  baseMachineSetupState,
  createMachineSetup,
  MachineSetup,
} from '../../state/nodes/machineSetupState';
import { nodeConfigCostsAtom, poolCostsAtom } from '../../state/costState';
import HelpLink from '../common/HelpLink';
import Section from '../common/Section';
import scrollToElement from '../../utils/scrollTo';
import PoolPanel from './PoolPanel';

export default function NodePoolsSection() {
  const [, setBase] = useAtom(baseMachineSetupState);
  const [additional, setAdditional] = useAtom(additionalMachineSetupState);
  const [basePool, ...additionalPools] = useAtomValue(poolCostsAtom);
  const subtotal = useAtomValue(nodeConfigCostsAtom);
  const pools = [basePool, ...additionalPools];
  const totalNodes = pools.reduce(
    (sum, { machine }) => sum + machine.minAutoscaler,
    0,
  );
  const totalMaxNodes = pools.reduce(
    (sum, { machine }) => sum + machine.maxAutoscaler,
    0,
  );
  const maxNodes = config.nodeConfig.AutoScalerMin.Max;

  // The pool just added: it appears below the fold, so it is brought into
  // view and its first field gets the focus once it has rendered.
  const addedId = useRef<string | null>(null);
  useEffect(() => {
    const id = addedId.current;
    if (!id) return;
    addedId.current = null;
    const index = additional.findIndex((m) => m.id === id);
    if (index < 0) return;
    const panel = `machine-setup-${index}`;
    scrollToElement(panel, { block: 'center' });
    document
      .getElementById(`${panel}-machine-type`)
      ?.focus({ preventScroll: true });
  }, [additional]);

  const add = () => {
    const id = crypto.randomUUID();
    addedId.current = id;
    setAdditional((prev) =>
      prev.concat(
        createMachineSetup(
          id,
          config.nodeConfig.AutoScalerMin.DefaultWorkerNodes,
        ),
      ),
    );
  };
  const update = (id: string, updated: MachineSetup) =>
    setAdditional((prev) => prev.map((m) => (m.id === id ? updated : m)));
  const remove = (id: string) =>
    setAdditional((prev) => prev.filter((m) => m.id !== id));

  return (
    <Section
      id="node-pools-section"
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
        <ToolbarButton
          icon="add"
          design="Transparent"
          overflowPriority="NeverOverflow"
          text="Add Pool"
          onClick={add}
        />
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
          updateMachine={(updated) => update(machine.id, updated)}
          onRemove={() => remove(machine.id)}
        />
      ))}
      {totalNodes > maxNodes && (
        <MessageStrip design="Critical" hideCloseButton>
          Your pools add up to {totalNodes} nodes, but a cluster runs at most{' '}
          {maxNodes} nodes across all pools.
        </MessageStrip>
      )}
      {totalNodes <= maxNodes && totalMaxNodes > maxNodes && (
        <MessageStrip design="Information" hideCloseButton>
          Your pools may scale to {totalMaxNodes} nodes together, but a cluster
          runs at most {maxNodes} nodes, so the cost at maximum cannot be
          reached in full.
        </MessageStrip>
      )}
    </Section>
  );
}

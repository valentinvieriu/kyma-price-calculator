import { ANCHORS } from '../anchors';
import { useEffect, useRef } from 'react';
import { useAtomValue, useSetAtom } from 'jotai';
import { MessageStrip } from '@ui5/webcomponents-react';
import { Label } from '@ui5/webcomponents-react/Label';
import { Text } from '@ui5/webcomponents-react/Text';
import Button from '../../ui/actions/Button';
import {
  additionalMachineSetupState,
  baseMachineSetupState,
  type MachineSetup,
} from '../../state/nodes/machineSetupState';
import {
  addPoolAtom,
  clonePoolAtom,
  removePoolAtom,
  updatePoolAtom,
} from '../../state/nodes/poolActions';
import { nodeLimitWarningAtom } from '../../state/nodes/nodeLimits';
import { poolCostsAtom } from '../../state/costState';
import { activeScenarioCategoriesAtom } from '../../state/scenarioState';
import { useOpenSettings } from '../Settings/SettingsDialog';
import { provisioningTargetAtom } from '../../state/nodes/provisioningState';
import { providerNames } from '../../state/nodes/cloudRegions';
import Section from '../common/Section';
import scrollToElement from '../../utils/scrollTo';
import ClusterResources from './ClusterResources';
import PoolPanel from './PoolPanel';
import { poolColor } from '../../state/nodes/clusterStats';
import './NodePoolsSection.css';

export default function NodePoolsSection() {
  const openSettings = useOpenSettings();
  const target = useAtomValue(provisioningTargetAtom);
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
  const clonePool = useSetAtom(clonePoolAtom);

  // The pool just added or cloned: it appears below the fold, so it is brought into
  // view and its first field gets the focus once it has rendered.
  const addedId = useRef<string | null>(null);
  useEffect(() => {
    const id = addedId.current;
    if (!id) return;
    addedId.current = null;
    const index = additional.findIndex((m) => m.id === id);
    if (index < 0) return;
    const machine = `machine-setup-${index}-vm-size`;
    scrollToElement(machine);
    document.getElementById(machine)?.focus({ preventScroll: true });
  }, [additional]);

  const add = () => {
    const id = crypto.randomUUID();
    addedId.current = id;
    addPool(id);
  };
  const clone = (source: MachineSetup) => {
    const id = crypto.randomUUID();
    addedId.current = id;
    clonePool({ source, id });
  };

  return (
    <Section
      id={ANCHORS.nodePools}
      title="Worker Node Pools"
      subtotal={subtotal}
    >
      <div className="pool-provider">
        <Label showColon wrappingType="None">
          Provider
        </Label>
        <Text className="pool-provider-value">
          {target ? `${providerNames[target.plan]} · ${target.region}` : 'All'}
        </Text>
        <Button
          compact
          icon="edit"
          design="Transparent"
          accessibleName="Cloud & Region"
          title="Cloud & Region"
          onClick={() => openSettings('cloud')}
        />
      </div>
      <PoolPanel
        id="base-pool"
        index={0}
        pool={basePool}
        color={poolColor(0, additional.length + 1)}
        showCost={additional.length > 0}
        updateMachine={setBase}
        onClone={() => clone(basePool.machine)}
      />
      {additional.map((machine, index) => (
        <PoolPanel
          key={machine.id}
          id={`machine-setup-${index}`}
          index={index + 1}
          pool={additionalPools[index]}
          color={poolColor(index + 1, additional.length + 1)}
          updateMachine={update}
          onClone={() => clone(machine)}
          onRemove={() => remove(machine.id)}
        />
      ))}
      {/* Add Pool sits where the new pool appears, after the last one. */}
      <div className="pool-add">
        <Button design="Transparent" onClick={add}>
          Add Pool
        </Button>
      </div>
      {warning && (
        <MessageStrip design={warning.design} hideCloseButton>
          {warning.text}
        </MessageStrip>
      )}
      <ClusterResources />
    </Section>
  );
}

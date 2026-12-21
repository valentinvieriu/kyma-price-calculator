import { useSetAtom } from 'jotai';
import type { MachineSetup } from '../../state/nodes/machineSetupState';
import { setPoolZonesAtom } from '../../state/nodes/poolActions';
import {
  zoneSupport,
  type ProvisioningTarget,
} from '../../state/nodes/provisioningPlans';
import SegmentedChoice from '../../ui/fields/SegmentedChoice';
import Field from '../common/Field';
import HelpLink from '../common/HelpLink';

interface Props {
  id: string;
  title: string;
  base: boolean;
  machine: MachineSetup;
  target: ProvisioningTarget | null;
}

export default function AvailabilityZonesField({
  id,
  title,
  base,
  machine,
  target,
}: Props) {
  const { haZones } = machine;
  const support = zoneSupport(machine, target);
  const blocked = support === 'single' || support === 'no-match';
  const apply = useSetAtom(setPoolZonesAtom);
  const name = `${title} Availability Zones`;
  const help = (
    <HelpLink docKey="availability-zones">About availability zones</HelpLink>
  );
  if (base)
    return (
      <Field
        label="Availability Zones"
        className="pool-placement"
        hintSubject={name}
        hint={
          <>
            Kyma distributes the base pool across three zones on supported
            plans. {help}
          </>
        }
      >
        <span className="pool-placement-value">
          {support === 'three' && '3 zones · '}Managed by Kyma
        </span>
      </Field>
    );

  const { note, description } = placementText(id, support, haZones);
  return (
    <Field
      label="Availability Zones"
      className="pool-placement"
      htmlFor={id}
      hintSubject={name}
      note={
        <span
          className={haZones && blocked ? 'pool-placement-conflict' : undefined}
        >
          {note}
        </span>
      }
      description={description}
      hint={
        <>
          {haZones === undefined &&
            'This estimate did not record the pool’s placement. Choose a zone option before provisioning. '}
          {support === 'single' &&
            'This machine supports only one zone in this region. For three zones, choose another machine or region. '}
          {support === 'unconfirmed' &&
            'Check three-zone support for SAP Cloud Infrastructure in the cockpit. '}
          For high availability (HA), Kyma spreads the nodes across three zones.
          You configure your app to spread its copies (replicas) across those
          zones. SAP recommends three zones for production. Changing zones after
          provisioning requires recreating the pool. {help}
        </>
      }
    >
      <SegmentedChoice
        id={id}
        className="pool-placement-value"
        accessibleName={name}
        options={[
          { value: 'one', label: '1 Zone' },
          {
            value: 'three',
            label: '3 Zones (HA)',
            disabled: blocked && !haZones,
          },
        ]}
        value={haZones ? 'three' : haZones === false ? 'one' : null}
        onChange={(value) => apply(machine, value === 'three')}
      />
    </Field>
  );
}

function placementText(
  id: string,
  support: ReturnType<typeof zoneSupport>,
  haZones?: boolean,
) {
  if (support === 'no-match') return { note: 'No matching machine' };
  if (haZones === undefined) return { note: 'Choose before provisioning' };
  if (!haZones)
    return {
      note: support === 'single' ? '1 zone only' : 'Can scale to zero',
      description: {
        id: `${id}-one`,
        text: 'If this zone goes down, apps running only in this pool can go offline.',
      },
    };
  if (support === 'single') return { note: '3 zones unavailable' };
  if (support === 'unconfirmed') return { note: 'Check zone support' };
  return {
    note: 'Minimum 3 nodes',
    description: {
      id: `${id}-three`,
      text: 'Run copies of your app in different zones so it can keep serving users if one zone goes down.',
    },
  };
}

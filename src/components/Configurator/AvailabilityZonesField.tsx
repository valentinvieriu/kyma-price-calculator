import { useState } from 'react';
import { createPortal } from 'react-dom';
import { useAtomValue, useSetAtom } from 'jotai';
import { timeConsumptionState } from '../../state/additionalConfig/timeConsumptionState';
import { applyConversionRateState } from '../../state/additionalConfig/applyConversionRateState';
import { poolCosts, type PoolCosts } from '../../state/costState';
import { costPrecisionAtom } from '../../state/displaySettings';
import {
  minimumNodes,
  type MachineSetup,
} from '../../state/nodes/machineSetupState';
import { setPoolZonesAtom } from '../../state/nodes/poolActions';
import { withAvailabilityZones } from '../../state/nodes/poolTransitions';
import {
  zoneSupport,
  type ProvisioningTarget,
} from '../../state/nodes/provisioningPlans';
import { describeBillingPeriod } from '../../utils/billingPeriod';
import {
  formatCU,
  formatCurrency,
  formatNumber,
  plural,
} from '../../utils/format';
import SegmentedChoice from '../../ui/fields/SegmentedChoice';
import Button from '../../ui/actions/Button';
import Dialog from '../../ui/overlays/Dialog';
import Field from '../common/Field';
import HelpLink from '../common/HelpLink';

interface Props {
  id: string;
  title: string;
  base: boolean;
  pool: PoolCosts;
  target: ProvisioningTarget | null;
}

function nodeRange({ minAutoscaler: min, maxAutoscaler: max }: MachineSetup) {
  return min === max
    ? plural(min, 'node')
    : `${formatNumber(min)}–${formatNumber(max)} nodes`;
}

function PlacementImpact({ pool }: { pool: PoolCosts }) {
  const hours = useAtomValue(timeConsumptionState);
  const rate = useAtomValue(applyConversionRateState);
  const precision = useAtomValue(costPrecisionAtom);
  const next = poolCosts(withAvailabilityZones(pool.machine, true), hours);
  const total = (p: PoolCosts) => p.computeCosts + p.volumeCosts;
  const increase = total(next) - total(pool);
  const cost = (p: PoolCosts) => formatCurrency(total(p) * rate, precision);
  return (
    <div className="kpc-stack">
      <div>
        Three zones require at least three nodes. This pool will change from{' '}
        <strong>{nodeRange(pool.machine)}</strong> to{' '}
        <strong>{nodeRange(next.machine)}</strong>.
      </div>
      <div>
        The estimated cost for {plural(hours, 'hour')}
        {pool.machine.additionalVolumeGib > 0 && ' including extra disk'}{' '}
        {increase > 0 ? (
          <>
            rises from {cost(pool)} to {cost(next)}. At the current load, that
            adds{' '}
            <strong>
              {formatCurrency(increase * rate, precision)} ·{' '}
              {formatCU(increase, precision)} per{' '}
              {describeBillingPeriod(hours).unit}
            </strong>
            .
          </>
        ) : (
          <>
            stays at <strong>{cost(next)}</strong> at the current load.
          </>
        )}
      </div>
      <div className="helper">
        To change zones after provisioning, you’ll need to recreate this pool.
      </div>
    </div>
  );
}

export default function AvailabilityZonesField({
  id,
  title,
  base,
  pool,
  target,
}: Props) {
  const { machine } = pool;
  const { haZones } = machine;
  const support = zoneSupport(machine, target);
  const blocked = support === 'single' || support === 'no-match';
  const apply = useSetAtom(setPoolZonesAtom);
  const [review, setReview] = useState<MachineSetup | null>(null);
  const pending = review === machine && !blocked;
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

  const choose = (value: string) => {
    const enable = value === 'three';
    if (enable && machine.minAutoscaler < minimumNodes(false, true)) {
      setReview(machine);
    } else {
      apply(machine, enable);
    }
  };
  const close = () => setReview(null);
  const note = placementNote(support, haZones);
  return (
    <>
      <Field
        label="Availability Zones"
        className="pool-placement"
        htmlFor={id}
        hintSubject={name}
        note={
          <span
            className={
              haZones && blocked ? 'pool-placement-conflict' : undefined
            }
          >
            {note}
          </span>
        }
        hint={
          <>
            {haZones === undefined &&
              'This estimate did not record the pool’s placement. Choose a zone option before provisioning. '}
            {support === 'single' &&
              'This machine supports only one zone in this region. For three zones, choose another machine or region. '}
            {support === 'unconfirmed' &&
              'Check three-zone support for SAP Cloud Infrastructure in the cockpit. '}
            SAP recommends three zones for production. Kyma picks the zones.
            Distribute application replicas across zones for resilience. A
            single-zone pool can scale down to zero. Changing placement after
            creation requires recreating the pool. {help}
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
          value={
            pending || haZones ? 'three' : haZones === false ? 'one' : null
          }
          onChange={choose}
        />
      </Field>
      {createPortal(
        <Dialog
          open={pending}
          headerText={`Enable Three Zones for ${title}`}
          initialFocus={`${id}-cancel`}
          onClose={close}
          footer={
            <>
              <Button
                design="Emphasized"
                accessibleName={`Apply Three Zones to ${title}`}
                onClick={() => {
                  close();
                  apply(machine, true);
                }}
              >
                Apply
              </Button>
              <Button
                design="Transparent"
                id={`${id}-cancel`}
                data-agent-hidden
                onClick={close}
              >
                Cancel
              </Button>
            </>
          }
        >
          <PlacementImpact pool={pool} />
        </Dialog>,
        document.body,
      )}
    </>
  );
}

function placementNote(
  support: ReturnType<typeof zoneSupport>,
  haZones?: boolean,
) {
  if (support === 'no-match') return 'No matching machine';
  if (haZones === undefined) return 'Choose before provisioning';
  if (support === 'single')
    return haZones ? '3 zones unavailable' : '1 zone only';
  if (support === 'unconfirmed' && haZones) return 'Check zone support';
  return haZones ? 'Minimum 3 nodes' : 'Can scale to zero';
}

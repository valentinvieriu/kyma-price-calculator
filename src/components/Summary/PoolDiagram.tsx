import type { CSSProperties } from 'react';
import { nodeResources } from '../../calculatorFunctions/resources/calculateResources';
import { poolName } from '../../state/breakdown/costLines';
import {
  POOL_ICON,
  STORAGE_IDENTITY,
} from '../../state/breakdown/kindIdentity';
import { poolColor } from '../../state/nodes/clusterStats';
import type { MachineSetup } from '../../state/nodes/machineSetupState';
import {
  zoneSupport,
  type ProvisioningTarget,
} from '../../state/nodes/provisioningPlans';
import { formatNumber, plural } from '../../utils/format';
import KindBadge from '../common/KindBadge';
import type { PlacedVolume } from './volumePlacement';

function nodeRange(min: number, max: number) {
  if (max === 0) return 'no nodes';
  return min === max
    ? plural(min, 'fixed node')
    : `${formatNumber(min)}–${formatNumber(max)} nodes`;
}

// Only the pool totals are known. Adding nodes round-robin gives a stable
// example placement as the maximum changes.
const zones = ['A', 'B', 'C'];
const inZone = (nodes: number, index: number) =>
  Math.floor((nodes + zones.length - 1 - index) / zones.length);

function Nodes({
  min,
  max,
  grouped,
  placement,
  zone,
}: {
  min: number;
  max: number;
  grouped: boolean;
  placement: PlacedVolume[][];
  zone?: number;
}) {
  const nodeIndex = (i: number) =>
    zone === undefined ? i : i * zones.length + zone;
  const mounted = placement.filter(
    (volumes, i) =>
      volumes.length && (zone === undefined || i % zones.length === zone),
  );
  if (mounted.length > 0) {
    // Keep an individual mark for every node with an attachment. Large
    // unmounted and scale-out groups only need a count alongside the mark.
    const empty = min - mounted.length;
    return (
      <div className="mounted-nodes">
        {mounted.map((volumes, i) => {
          const label = volumes
            .map(
              (volume) =>
                `Volume ${formatNumber(volume.number)} (${formatNumber(volume.gib)} GiB)`,
            )
            .join(', ');
          const description = `Example for node ${formatNumber(nodeIndex(i) + 1)} with ${label}`;
          return (
            <span
              className="mounted-node"
              key={i}
              role="img"
              aria-label={description}
              title={description}
            >
              <span className="node-mark" />
              <span className="node-mount">
                <KindBadge {...STORAGE_IDENTITY.persistent} size="small" />
                <span>×{formatNumber(volumes.length)}</span>
              </span>
            </span>
          );
        })}
        <NodeCount count={empty} />
        <NodeCount count={max - min} scaleOut />
      </div>
    );
  }
  // At large sizes, group like nodes instead of squeezing hundreds of
  // individual marks into the width of one pool.
  return (
    <div className="pool-nodes" aria-hidden="true">
      {max === 0 && '–'}
      {grouped ? (
        <>
          {min > 0 && <span className="node-mark" style={{ flex: min }} />}
          {max > min && (
            <span className="node-mark scale-out" style={{ flex: max - min }} />
          )}
        </>
      ) : (
        Array.from({ length: max }, (_, i) => (
          <span
            key={i}
            className={i < min ? 'node-mark' : 'node-mark scale-out'}
          />
        ))
      )}
    </div>
  );
}

function NodeCount({ count, scaleOut }: { count: number; scaleOut?: boolean }) {
  if (!count) return null;
  return (
    <span className="unmounted-nodes" aria-hidden="true">
      {Array.from({ length: count <= 3 ? count : 1 }, (_, i) => (
        <span
          key={i}
          className={scaleOut ? 'node-mark scale-out' : 'node-mark'}
        />
      ))}
      {count > 3 && <span>×{formatNumber(count)}</span>}
    </span>
  );
}

interface Props {
  pool: MachineSetup;
  index: number;
  count: number;
  target: ProvisioningTarget | null;
  placement: PlacedVolume[][];
}

export default function PoolDiagram({
  pool,
  index,
  count,
  target,
  placement,
}: Props) {
  const { minAutoscaler: min, maxAutoscaler: max } = pool;
  const { vcpus, memoryGib, diskGib } = nodeResources(pool);
  const color = poolColor(index, count);
  const grouped = max > 20;
  const support = zoneSupport(pool, target);
  const base = index === 0;
  const spread = base
    ? support === 'three' || support === 'unspecified'
    : pool.haZones;
  const conflict = support === 'no-match' || (spread && support === 'single');
  const placementLabel = spread
    ? '3 zones (HA)'
    : base
      ? 'Managed by Kyma'
      : pool.haZones === false
        ? '1 zone'
        : 'Zones unspecified';
  // VM sizes mostly double between steps. Keep the smallest mark legible
  // and the largest one within the same row.
  const style = {
    '--pool-color': color,
    '--node-height': `${0.5 + Math.log2(vcpus) * 0.25}rem`,
    '--node-width': `${0.5 + Math.log2(memoryGib) * 0.125}rem`,
  } as CSSProperties;
  return (
    <div
      className="architecture-pool"
      role="group"
      aria-label={poolName(index)}
      style={style}
    >
      <strong>
        <KindBadge icon={POOL_ICON} color={color} size="small" />
        {poolName(index)}
      </strong>
      <span>{nodeRange(min, max)}</span>
      <span className="zone-summary">
        {placementLabel}
        {conflict && ' · Estimate only'}
        {support === 'unconfirmed' && (base || spread) && ' · Check support'}
      </span>
      {spread ? (
        <div className="pool-zones">
          {zones.map((zone, i) => {
            const low = inZone(min, i);
            const high = inZone(max, i);
            return (
              <div key={zone}>
                <span className="zone-label">
                  Zone {zone}
                  <span className="visually-hidden">
                    , {nodeRange(low, high)}
                  </span>
                </span>
                <Nodes
                  min={low}
                  max={high}
                  grouped={grouped}
                  placement={placement}
                  zone={i}
                />
                <span aria-hidden="true" className="zone-count">
                  {formatNumber(low)}
                  {high > low && `–${formatNumber(high)}`}
                </span>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="pool-single-group">
          <Nodes min={min} max={max} grouped={grouped} placement={placement} />
        </div>
      )}
      <span>
        {formatNumber(vcpus)} vCPU · {formatNumber(memoryGib)} GiB RAM
      </span>
      <span className="pool-disk">
        <KindBadge {...STORAGE_IDENTITY.nodeDisk} size="small" />
        {formatNumber(diskGib)} GiB local disk
      </span>
    </div>
  );
}

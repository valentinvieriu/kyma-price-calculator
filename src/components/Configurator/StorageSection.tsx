import { ANCHORS } from '../anchors';
import { ReactNode, useId, useState } from 'react';
import { PrimitiveAtom, useAtom, useAtomValue } from 'jotai';
import { Label } from '@ui5/webcomponents-react/Label';
import config from '../../config.json';
import { storageCostBreakdownAtom } from '../../state/costState';
import { activeNodeVolumeAtom } from '../../state/scenarioState';
import { storageGroupsAtom } from '../../state/storage/storageGroupsState';
import { storageStatsAtom } from '../../state/storage/storageStats';
import { GiBQuantityState } from '../../state/storage/GiBQuantityState';
import { nfsGiBQuantityState } from '../../state/storage/nfsGiBQuantityState';
import { snapshotGiBQuantityState } from '../../state/storage/snapshotGiBQuantityState';
import { timeConsumptionState } from '../../state/additionalConfig/timeConsumptionState';
import {
  REQUESTED_SIZE_STEP_GIB,
  STORAGE_BLOCK_SIZE_GIB,
} from '../../calculatorFunctions/storageCosts/storageBlocks';
import {
  BLOCK_RATE_LABEL,
  FREE_STORAGE_BLOCKS,
  FREE_STORAGE_GIB,
  storageRowView,
} from '../../calculatorFunctions/storageCosts/storageRowView';
import { formatCU } from '../../utils/format';
import { costPrecisionAtom } from '../../state/displaySettings';
import Formula from '../common/Formula';
import HelpLink from '../common/HelpLink';
import HintToggle from '../common/HintToggle';
import NumberInput from '../common/NumberInput';
import Section from '../common/Section';
import StatSummary from '../common/StatSummary';
import './StorageSection.css';

const FREE_BLOCKS = FREE_STORAGE_BLOCKS;
const FREE_GIB = FREE_STORAGE_GIB;

interface RangeSettings {
  Min: number;
  Max: number;
  Step: number;
}

interface AboutProps {
  id: string;
  label: string;
  // How applications can use this storage, e.g. "Shared across nodes".
  usage: string;
  // An explanation behind an info button, so the three inputs share a baseline.
  description?: ReactNode;
}

function StorageAbout({ id, label, usage, description }: AboutProps) {
  const [open, setOpen] = useState(false);
  const descriptionId = useId();

  return (
    <div className="storage-row-about">
      <div className="storage-row-title">
        <Label for={id}>{label}</Label>
        {description && (
          <HintToggle
            subject={label}
            open={open}
            controls={descriptionId}
            onToggle={() => setOpen(!open)}
          />
        )}
        <span className="storage-row-usage">{usage}</span>
      </div>
      {description && open && (
        <div className="storage-row-description" id={descriptionId}>
          {description}
        </div>
      )}
    </div>
  );
}

interface RowProps extends AboutProps {
  // What to enter, e.g. "Your application data".
  quantityLabel: string;
  quantityAtom: PrimitiveAtom<number>;
  settings: RangeSettings;
  multiplier: number;
  freeBlocks: number;
  cost: number;
  // Capacity the cluster brings for free. The stored size includes it, but
  // people enter only their own: the field shows and sets the size without it.
  includedGib?: number;
}

// One storage kind: what it is on the left, how much and what it costs on the
// right.
function StorageRow({
  quantityLabel,
  quantityAtom,
  settings,
  multiplier,
  freeBlocks,
  cost,
  includedGib = 0,
  ...about
}: RowProps) {
  const [gib, setGib] = useAtom(quantityAtom);
  const hours = useAtomValue(timeConsumptionState);
  const { note, expression } = storageRowView({
    gib,
    freeBlocks,
    multiplier,
    hours,
  });
  const entered = Math.max(0, gib - includedGib);

  return (
    <div className="storage-row">
      <StorageAbout {...about} />
      <div className="storage-row-amount">
        <span className="storage-quantity-label">{quantityLabel}</span>
        <NumberInput
          id={about.id}
          value={entered}
          setValue={(value) => setGib(value > 0 ? value + includedGib : 0)}
          min={settings.Min}
          max={settings.Max - includedGib}
          step={settings.Step}
          snapStep={REQUESTED_SIZE_STEP_GIB}
          unit="GiB"
          accessibleName={`${about.label}: ${quantityLabel}`}
        />
        {includedGib > 0 && (
          <div className="storage-included">
            + {includedGib} GiB included with every cluster (free)
          </div>
        )}
        {note && <div className="field-note">{note}</div>}
        {expression && <Formula lines={[{ expression, result: cost }]} />}
      </div>
    </div>
  );
}

export default function StorageSection() {
  const groups = useAtomValue(storageGroupsAtom);
  const stats = useAtomValue(storageStatsAtom);
  const breakdown = useAtomValue(storageCostBreakdownAtom);
  // Extra node disks follow the inspected autoscaling scenario.
  const nodeVolume = useAtomValue(activeNodeVolumeAtom);
  const precision = useAtomValue(costPrecisionAtom);

  return (
    <Section
      id={ANCHORS.storage}
      title="Storage"
      description={
        <>
          Where your applications keep data, and copies of it. Billed in{' '}
          {STORAGE_BLOCK_SIZE_GIB} GiB blocks at {BLOCK_RATE_LABEL} per block.
          {nodeVolume > 0 &&
            ` Includes ${formatCU(nodeVolume, precision)} for extra node disks, set in each pool.`}
        </>
      }
      subtotal={groups.total}
      optional
    >
      <div className="storage-rows">
        <StorageRow
          id="gib-quantity-input"
          label="Persistent Volumes"
          usage="Attached to one node at a time"
          description={
            <>
              Disk volumes your applications request with a persistent volume
              claim (PVC). Pods on the same node can share one. The first{' '}
              {FREE_GIB} GiB are free and used by the cluster for its own
              operational data.{' '}
              <HelpLink docKey="persistent-volumes">
                Persistent volumes (Kubernetes)
              </HelpLink>
            </>
          }
          quantityLabel="Your application data"
          includedGib={FREE_GIB}
          quantityAtom={GiBQuantityState}
          settings={config.Storage}
          multiplier={1}
          freeBlocks={FREE_BLOCKS}
          cost={breakdown.standard}
        />
        <StorageRow
          id="nfs-gib-quantity-input"
          label="Shared File Storage (NFS)"
          usage="Shared across nodes"
          description={
            <>
              One volume that applications on any node can mount at the same
              time; count each shared volume once. Needs the Cloud Manager
              module and is available on AWS and Google Cloud. Billed at{' '}
              {config.NFSStorage.multiplier}× the block price.{' '}
              <HelpLink docKey="nfs">Create shared NFS storage</HelpLink>
            </>
          }
          quantityLabel="Total shared capacity"
          quantityAtom={nfsGiBQuantityState}
          settings={config.NFSStorage}
          multiplier={config.NFSStorage.multiplier}
          freeBlocks={0}
          cost={breakdown.nfs}
        />
        <StorageRow
          id="snapshot-gib-quantity-input"
          label="Volume Snapshots"
          usage="Copies, not live capacity"
          description={
            <>
              Point-in-time copies of persistent volumes on AWS, Azure and
              Google Cloud; NFS storage isn&apos;t covered.{' '}
              <HelpLink docKey="volume-snapshots">
                Create a volume snapshot
              </HelpLink>
            </>
          }
          quantityLabel="Retained snapshot storage"
          quantityAtom={snapshotGiBQuantityState}
          settings={config.SnapshotStorage}
          multiplier={config.SnapshotStorage.multiplier}
          freeBlocks={0}
          cost={breakdown.snapshot}
        />
      </div>
      <StatSummary
        id="storage-total"
        title="Storage Total"
        caption={
          stats.some(({ share }) => share)
            ? 'Share of the storage cost'
            : undefined
        }
        stats={stats}
      />
    </Section>
  );
}

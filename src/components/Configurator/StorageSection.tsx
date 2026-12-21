import { ANCHORS } from '../anchors';
import { ReactNode, useEffect, useRef } from 'react';
import { useAtomValue, useSetAtom } from 'jotai';
import config from '../../config.json';
import {
  storageCostBreakdownAtom,
  storageItemCostsAtom,
} from '../../state/costState';
import { activeNodeVolumeAtom } from '../../state/scenarioState';
import { storageGroupsAtom } from '../../state/storage/storageGroupsState';
import { storageStatsAtom } from '../../state/storage/storageStats';
import {
  addStorageItemAtom,
  canAddStorageItem,
  removeStorageItemAtom,
  STORAGE_SETTINGS,
  storageItemsState,
  StorageKind,
  updateStorageItemAtom,
} from '../../state/storage/storageItems';
import { timeConsumptionState } from '../../state/additionalConfig/timeConsumptionState';
import { applyConversionRateState } from '../../state/additionalConfig/applyConversionRateState';
import {
  REQUESTED_SIZE_STEP_GIB,
  STORAGE_BLOCK_SIZE_GIB,
} from '../../calculatorFunctions/storageCosts/storageBlocks';
import {
  BLOCK_RATE_LABEL,
  FREE_STORAGE_GIB,
  storageRowView,
} from '../../calculatorFunctions/storageCosts/storageRowView';
import { formatCU, formatCurrency } from '../../utils/format';
import { costPrecisionAtom } from '../../state/displaySettings';
import scrollToElement from '../../utils/scrollTo';
import HelpLink from '../common/HelpLink';
import { ItemGroup, ItemList, ItemRow } from '../common/ItemGroup';
import { STORAGE_IDENTITY } from '../../state/breakdown/kindIdentity';
import { useOpenSettings } from '../Settings/SettingsDialog';
import { provisioningTargetAtom } from '../../state/nodes/provisioningState';
import {
  supportsNfs,
  supportsSnapshots,
} from '../../state/nodes/cloudAvailability';
import Link from '../../ui/actions/Link';
import NumberInput from '../common/NumberInput';
import Section from '../common/Section';
import StatSummary from '../common/StatSummary';

const FREE_GIB = FREE_STORAGE_GIB;

const itemInputId = (idPrefix: string, index: number) => `${idPrefix}-${index}`;
const addButtonId = (idPrefix: string) => `${idPrefix}-add`;

const BREAKDOWN_KEYS = {
  persistent: 'standard',
  nfs: 'nfs',
  snapshot: 'snapshot',
} as const satisfies Record<StorageKind, string>;

interface KindProps {
  kind: StorageKind;
  // Prefix of the element IDs, e.g. "persistent-volume".
  idPrefix: string;
  title: string;
  // How applications can use this storage, e.g. "Shared across nodes".
  usage: ReactNode;
  description: ReactNode;
  // One item, in title case, e.g. "Persistent Volume".
  itemLabel: string;
  // Short visible name of a row, e.g. "Volume", numbered after it.
  rowLabel: string;
  emptyText: string;
  multiplier: number;
  // A row that is always there and free, before the user's rows.
  includedRow?: ReactNode;
}

// One storage kind as a card like a pool: its subtotal in the header, a row
// per item, and Add where the next row will appear.
function StorageKindGroup({
  kind,
  idPrefix,
  title,
  usage,
  description,
  itemLabel,
  rowLabel,
  emptyText,
  multiplier,
  includedRow,
}: KindProps) {
  const all = useAtomValue(storageItemsState);
  const items = all[kind];
  const costs = useAtomValue(storageItemCostsAtom)[kind];
  const subtotal = useAtomValue(storageCostBreakdownAtom)[BREAKDOWN_KEYS[kind]];
  const hours = useAtomValue(timeConsumptionState);
  const rate = useAtomValue(applyConversionRateState);
  const precision = useAtomValue(costPrecisionAtom);
  const add = useSetAtom(addStorageItemAtom);
  const update = useSetAtom(updateStorageItemAtom);
  const remove = useSetAtom(removeStorageItemAtom);
  const settings = STORAGE_SETTINGS[kind];
  const money = (cu: number) => formatCurrency(cu * rate, precision);

  // Focus follows the edit, as for pools: a new item's field after Add, and
  // after Remove the next row, or Add when the last one went.
  const focusAfter = useRef<{ id: string } | { index: number } | null>(null);
  useEffect(() => {
    const target = focusAfter.current;
    if (!target) return;
    focusAfter.current = null;
    const index =
      'id' in target
        ? items.findIndex((item) => item.id === target.id)
        : Math.min(target.index, items.length - 1);
    const id =
      index >= 0 ? itemInputId(idPrefix, index) : addButtonId(idPrefix);
    scrollToElement(id);
    document.getElementById(id)?.focus({ preventScroll: true });
  }, [items, idPrefix]);

  const rows = items.map((item, index) => {
    const name = `${itemLabel} ${index + 1}`;
    const id = itemInputId(idPrefix, index);
    const { note, expression } = storageRowView({
      gib: item.gib,
      freeBlocks: 0,
      multiplier,
      hours,
    });
    return (
      <ItemRow
        key={item.id}
        label={`${rowLabel} ${index + 1}`}
        htmlFor={id}
        control={
          <NumberInput
            id={id}
            value={item.gib}
            setValue={(gib) => update({ kind, id: item.id, gib })}
            min={settings.Min}
            max={settings.Max}
            step={settings.Step}
            snapStep={REQUESTED_SIZE_STEP_GIB}
            unit="GiB"
            accessibleName={`${name} Size`}
          />
        }
        detail={
          <>
            {note && <div>{note}</div>}
            {expression && <div>{expression}</div>}
          </>
        }
        cost={money(costs[index] ?? 0)}
        removeName={`Remove ${name}`}
        onRemove={() => {
          focusAfter.current = { index };
          remove({ kind, id: item.id });
        }}
      />
    );
  });

  return (
    <ItemGroup
      id={`${idPrefix}s`}
      title={title}
      identity={STORAGE_IDENTITY[kind]}
      summary={usage}
      description={description}
      cost={items.length > 1 ? money(subtotal) : undefined}
      addLabel={`Add ${rowLabel}`}
      addName={`Add ${itemLabel}`}
      addId={addButtonId(idPrefix)}
      canAdd={canAddStorageItem(all, kind)}
      limitNote={`Up to ${settings.MaxItems} in this estimate.`}
      onAdd={() => {
        const id = crypto.randomUUID();
        focusAfter.current = { id };
        add({ kind, id });
      }}
      emptyText={emptyText}
      empty={!includedRow && rows.length === 0}
    >
      <ItemList>
        {includedRow}
        {rows}
      </ItemList>
    </ItemGroup>
  );
}

export default function StorageSection() {
  const openSettings = useOpenSettings();
  const target = useAtomValue(provisioningTargetAtom);
  const groups = useAtomValue(storageGroupsAtom);
  const stats = useAtomValue(storageStatsAtom);
  // Extra node disks follow the inspected autoscaling scenario.
  const nodeVolume = useAtomValue(activeNodeVolumeAtom);
  const precision = useAtomValue(costPrecisionAtom);

  return (
    <Section
      id={ANCHORS.storage}
      title="Storage"
      description={
        <>
          Where your applications keep data, and copies of it. Each volume,
          share and snapshot is billed on its own in {STORAGE_BLOCK_SIZE_GIB}{' '}
          GiB blocks at {BLOCK_RATE_LABEL} per block.
          {nodeVolume > 0 &&
            ` Includes ${formatCU(nodeVolume, precision)} for extra node disks, set in each pool.`}
        </>
      }
      subtotal={groups.total}
      optional
    >
      <StorageKindGroup
        kind="persistent"
        idPrefix="persistent-volume"
        title="Persistent Volumes"
        usage="Attached to one node at a time"
        description={
          <>
            Disk volumes your applications request with a persistent volume
            claim (PVC), one row per claim. Pods on the same node can share one.
            The cluster keeps a {FREE_GIB} GiB volume of its own for operational
            data, at no cost.{' '}
            <HelpLink docKey="persistent-volumes">
              Persistent volumes (Kubernetes)
            </HelpLink>
          </>
        }
        itemLabel="Persistent Volume"
        rowLabel="Volume"
        emptyText="No application volumes."
        multiplier={1}
        includedRow={
          <ItemRow
            label="Cluster"
            control={<span className="item-fixed">{FREE_GIB} GiB</span>}
            detail="Kept by the cluster for operational data"
            cost="Included"
            free
          />
        }
      />
      <StorageKindGroup
        kind="nfs"
        idPrefix="nfs-share"
        title="Shared File Storage (NFS)"
        usage={
          <>
            {!target
              ? 'Available on AWS and Google Cloud'
              : supportsNfs(target)
                ? 'Available with Cloud Manager'
                : `NFS unavailable in ${target.region} · Estimate only`}
            {' · '}
            <Link
              accessibleName="Check NFS Availability"
              onClick={() => openSettings('cloud', 'nfs')}
            >
              Check Availability
            </Link>
          </>
        }
        description={
          <>
            Volumes that applications on any node can mount at the same time;
            one row per shared volume, however many mount it. Needs the Cloud
            Manager module and is available on AWS and Google Cloud. Billed at{' '}
            {config.NFSStorage.multiplier}× the block price.{' '}
            <HelpLink docKey="nfs">Create shared NFS storage</HelpLink>
          </>
        }
        itemLabel="Shared File Storage"
        rowLabel="Share"
        emptyText="No shared file storage."
        multiplier={config.NFSStorage.multiplier}
      />
      <StorageKindGroup
        kind="snapshot"
        idPrefix="volume-snapshot"
        title="Volume Snapshots"
        usage={
          <>
            {!target
              ? 'Available on AWS, Azure and Google Cloud'
              : supportsSnapshots(target)
                ? 'Available for persistent volumes'
                : `Snapshots unavailable in ${target.region} · Estimate only`}
            {' · '}
            <Link
              accessibleName="Check Snapshot Availability"
              onClick={() => openSettings('cloud', 'snapshot')}
            >
              Check Availability
            </Link>
          </>
        }
        description={
          <>
            Point-in-time copies of persistent volumes on AWS, Azure and Google
            Cloud, one row per retained snapshot; NFS storage isn&apos;t
            covered.{' '}
            <HelpLink docKey="volume-snapshots">
              Create a volume snapshot
            </HelpLink>
          </>
        }
        itemLabel="Volume Snapshot"
        rowLabel="Snapshot"
        emptyText="No snapshots."
        multiplier={config.SnapshotStorage.multiplier}
      />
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

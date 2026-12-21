import { useState } from 'react';
import { createPortal } from 'react-dom';
import { useAtomValue } from 'jotai';
import { Icon } from '@ui5/webcomponents-react/Icon';
import { FREE_STORAGE_GIB } from '../../calculatorFunctions/storageCosts/storageRowView';
import { redisInstancesState } from '../../state/additionalConfig/redisState';
import {
  networkPreviewAtom,
  type NetworkPreview,
} from '../../state/architecture';
import {
  NETWORK_IDENTITY,
  REDIS_IDENTITY,
  STORAGE_IDENTITY,
} from '../../state/breakdown/kindIdentity';
import { canScaleAtom, machineSetupsAtom } from '../../state/costState';
import { provisioningTargetAtom } from '../../state/nodes/provisioningState';
import { storageSizesAtom } from '../../state/storage/storageItems';
import Button from '../../ui/actions/Button';
import Dialog from '../../ui/overlays/Dialog';
import { formatNumber, plural } from '../../utils/format';
import KindBadge from '../common/KindBadge';
import useMediaQuery from '../common/useMediaQuery';
import PoolDiagram from './PoolDiagram';
import { examplePlacement } from './volumePlacement';
import './Architecture.css';

const gib = (value: number) => `${formatNumber(value)} GiB`;
const total = (sizes: number[]) => gib(sizes.reduce((a, b) => a + b, 0));

function NetworkPaths({ waf, peering }: NetworkPreview) {
  if (!waf && !peering) return null;
  return (
    <div className="architecture-network">
      {waf && (
        <div className="architecture-path">
          <span>
            <Icon name="world" mode="Decorative" /> Web traffic
          </span>
          <strong className="architecture-hop">
            <KindBadge {...NETWORK_IDENTITY.waf} size="small" />
            WAF
          </strong>
          <span className="visually-hidden">
            Web requests pass through the firewall to Kyma.
          </span>
        </div>
      )}
      {peering && (
        <div className="architecture-path architecture-peer">
          <span>
            <Icon name="private" mode="Decorative" /> Peer VPC
          </span>
          <strong className="architecture-hop">
            <KindBadge {...NETWORK_IDENTITY.peering} size="small" />
            VPC Peering
          </strong>
          <span className="visually-hidden">
            The peer VPC and Kyma network are connected in both directions.
          </span>
        </div>
      )}
    </div>
  );
}

// The graph always joins the pools before branching to the shared services.
// Align the ports with the centres of the grid columns in both views.
function Connections({
  columns,
  outgoing,
}: {
  columns: number;
  outgoing?: boolean;
}) {
  return (
    <svg
      className="architecture-links"
      viewBox="0 0 400 24"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      {Array.from({ length: columns }, (_, i) => {
        const x = ((i + 0.5) * 400) / columns;
        return outgoing ? (
          <g key={i}>
            <path d={`M200 0 C200 13 ${x} 3 ${x} 21`} />
            <path d={`M${x - 4} 16 l4 6 4 -6`} />
          </g>
        ) : (
          <g key={i}>
            <path d={`M${x} 0 C${x} 18 200 9 200 24`} />
            <circle cx={x} cy="2" r="2" />
          </g>
        );
      })}
    </svg>
  );
}

function Diagram({ expand }: { expand?: () => void }) {
  const pools = useAtomValue(machineSetupsAtom);
  const target = useAtomValue(provisioningTargetAtom);
  const canScale = useAtomValue(canScaleAtom);
  const { persistent, nfs, snapshot } = useAtomValue(storageSizesAtom);
  const caches = useAtomValue(redisInstancesState);
  const preview = useAtomValue(networkPreviewAtom);
  const shared = nfs.length > 0 || caches.length > 0;
  const placement = examplePlacement(pools, persistent);
  const desktop = useMediaQuery('(min-width: 961px)');
  const wrap = pools.length > (!expand && desktop ? 4 : 2);
  const columns = wrap ? 2 : pools.length;
  return (
    <figure className="architecture" aria-label="Cluster architecture">
      <NetworkPaths {...preview} />
      <div className="architecture-runtime">
        <div className="architecture-root">
          <img src="./kyma-logo.png" alt="" width="24" height="24" />
          <strong>Kyma Runtime</strong>
          {expand && (
            <Button
              compact
              design="Transparent"
              icon="full-screen"
              accessibleName="View Architecture Full Screen"
              onClick={expand}
            />
          )}
        </div>
        <div
          className={
            wrap && shared
              ? 'architecture-pools pool-branches'
              : 'architecture-pools'
          }
          style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
        >
          {pools.map((pool, index) => (
            <PoolDiagram
              key={pool.id}
              pool={pool}
              index={index}
              count={pools.length}
              target={target}
              placement={placement[index]}
            />
          ))}
        </div>
        {shared && (
          <div className="architecture-shared">
            <Connections columns={wrap ? 1 : columns} />
            <div className="shared-label">
              {pools.length > 1 ? 'Shared Across Pools' : 'Shared Across Nodes'}
            </div>
            <Connections
              columns={Number(nfs.length > 0) + Number(caches.length > 0)}
              outgoing
            />
            <div className="shared-resources">
              {nfs.length > 0 && (
                <div>
                  <strong>
                    <KindBadge {...STORAGE_IDENTITY.nfs} size="small" />
                    {plural(nfs.length, 'NFS share')}
                  </strong>
                  {total(nfs)}
                </div>
              )}
              {caches.length > 0 && (
                <div>
                  <strong>
                    <KindBadge {...REDIS_IDENTITY} size="small" />
                    {plural(caches.length, 'Redis cache')}
                  </strong>
                  {caches.length === 1 && <span>{caches[0].tier} · </span>}
                  {total(caches.map((cache) => cache.storageGib))}
                </div>
              )}
            </div>
          </div>
        )}
        {/* The included volume and snapshots have no per-node allocation. */}
        <div className="architecture-volumes">
          <div>
            <KindBadge {...STORAGE_IDENTITY.persistent} size="small" />
            <span>Cluster volume · {gib(FREE_STORAGE_GIB)} included</span>
          </div>
          {persistent.length > 0 && (
            <div>
              <KindBadge {...STORAGE_IDENTITY.persistent} size="small" />
              <span>
                {plural(persistent.length, 'persistent volume')} ·{' '}
                {total(persistent)}
              </span>
            </div>
          )}
          {snapshot.length > 0 && (
            <div>
              <KindBadge {...STORAGE_IDENTITY.snapshot} size="small" />
              <span>
                {plural(snapshot.length, 'snapshot')} · {total(snapshot)}
              </span>
            </div>
          )}
        </div>
      </div>
      <figcaption className="caption">
        <div className="node-key">
          {canScale && (
            <>
              <span>Minimum</span>
              <span>Scale-out</span>
            </>
          )}
          <span>CPU, RAM and disk per node</span>
        </div>
        <div>
          {target
            ? 'Kyma selects the zones. Node placement is illustrative.'
            : 'Example node placement on a plan with a three-zone base pool. Kyma selects the zones.'}
        </div>
        {persistent.length > 0 && (
          <div>Volume badges show one possible placement at minimum size.</div>
        )}
        {persistent.length > 0 && snapshot.length === 0 && (
          <div>No volume snapshots in this estimate.</div>
        )}
        {pools.length > 1 && nfs.length === 0 && (
          <div>No shared file storage (NFS) in this estimate.</div>
        )}
        {(preview.waf || preview.peering) &&
          'Network previews are excluded from pricing and shared links.'}
      </figcaption>
    </figure>
  );
}

export default function Architecture() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Diagram expand={() => setOpen(true)} />
      {createPortal(
        <Dialog
          open={open}
          stretch
          className="architecture-dialog"
          headerText="Cluster Architecture"
          initialFocus="architecture-close"
          onClose={() => setOpen(false)}
        >
          <Diagram />
        </Dialog>,
        document.body,
      )}
    </>
  );
}

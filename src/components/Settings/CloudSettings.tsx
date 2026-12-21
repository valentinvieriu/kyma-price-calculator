import { useState } from 'react';
import { useAtom, useAtomValue } from 'jotai';
import { machineSetupsAtom } from '../../state/costState';
import { storageItemsState } from '../../state/storage/storageItems';
import {
  availability,
  availabilityTopics,
  type AvailabilityTopic,
} from '../../state/nodes/cloudAvailability';
import {
  areaOf,
  cloudAreas,
  providerNames,
} from '../../state/nodes/cloudRegions';
import {
  PROVISIONING_PLANS,
  type ProvisioningTarget,
} from '../../state/nodes/provisioningPlans';
import {
  provisioningTargetAtom,
  regionsAtom,
} from '../../state/nodes/provisioningState';
import Field from '../common/Field';
import HelpLink from '../common/HelpLink';
import Link from '../../ui/actions/Link';
import Button from '../../ui/actions/Button';
import ListChoice from '../../ui/fields/ListChoice';
import Select from '../../ui/fields/Select';
import './CloudSettings.css';

const providers = [
  { value: 'all', label: 'All Providers' },
  ...PROVISIONING_PLANS,
];
const explanation = {
  estimate:
    'Checks machines, availability zones, extra disk, NFS and snapshots in your estimate.',
  nfs: 'NFS requires Cloud Manager on AWS or Google Cloud.',
  snapshot:
    'Volume snapshots cover persistent volumes on AWS, Azure and Google Cloud.',
  waf: 'WAF is planned first on AWS. Regional availability is unconfirmed.',
};

interface Props {
  initialTopic: AvailabilityTopic;
  onClose: () => void;
}

export default function CloudSettings({ initialTopic, onClose }: Props) {
  const [target, setTarget] = useAtom(provisioningTargetAtom);
  const remembered = useAtomValue(regionsAtom);
  const machines = useAtomValue(machineSetupsAtom);
  const storage = useAtomValue(storageItemsState);
  const [topic, setTopic] = useState(initialTopic);
  const [provider, setProvider] = useState<string>('all');
  const [area, setArea] = useState(
    areaOf(target?.region)?.name ?? cloudAreas[0].name,
  );
  const areas = cloudAreas.flatMap((group) => {
    const regions = group.regions
      .filter((item) => provider === 'all' || item.plan === provider)
      .map((item) => ({
        ...item,
        ...availability(item, topic, machines, storage),
      }))
      .toSorted(
        (a, b) =>
          Number(b.matches || b.planned) - Number(a.matches || a.planned),
      );
    if (!regions.length) return [];
    return {
      ...group,
      regions,
      highlight: regions.some((item) => item.matches || item.planned),
    };
  });
  const active = areas.find((item) => item.name === area) ?? areas[0];
  const apply = (choice: ProvisioningTarget | null) => {
    setTarget(choice);
    onClose();
  };
  const rollout = topic === 'waf';
  return (
    <div className="cloud-settings">
      <div className="cloud-controls">
        <Field
          label="Cloud Provider"
          htmlFor="cloud-provider"
          hint={
            <>
              Compare Kyma machines in the{' '}
              <HelpLink docKey="machine-types">base pool</HelpLink> and{' '}
              <HelpLink docKey="additional-machine-types">
                additional pools
              </HelpLink>
              . Check{' '}
              <HelpLink docKey="regions">regions for your subaccount</HelpLink>{' '}
              before provisioning. Map markers use rounded{' '}
              <HelpLink href="https://www.geonames.org/">GeoNames</HelpLink>{' '}
              coordinates under{' '}
              <HelpLink href="https://creativecommons.org/licenses/by/4.0/">
                CC BY 4.0
              </HelpLink>
              .
            </>
          }
        >
          <Select
            id="cloud-provider"
            accessibleName="Cloud Provider"
            value={provider}
            options={providers}
            onChange={(value) => {
              setProvider(value);
              const next = PROVISIONING_PLANS.find(
                (item) => item.value === value,
              );
              if (next) {
                const group = areaOf(remembered[next.value] ?? next.regions[0]);
                if (group) setArea(group.name);
              }
            }}
          />
        </Field>
        <Field
          label="Availability For"
          htmlFor="cloud-availability"
          hint={explanation[topic]}
        >
          <Select
            id="cloud-availability"
            accessibleName="Availability For"
            value={topic}
            options={availabilityTopics}
            onChange={(value) => {
              const next = availabilityTopics.find(
                (item) => item.value === value,
              );
              if (next) setTopic(next.value);
            }}
          />
        </Field>
      </div>
      <div className="cloud-map-wrap">
        {/* Map Area is the keyboard and agent equivalent of the pins. */}
        <div className="cloud-map" data-agent-hidden>
          {areas.map((item) => (
            <Button
              key={item.name}
              compact
              tabIndex={-1}
              className={`cloud-pin${item.highlight ? ' cloud-pin--match' : ''}${item.name === active.name ? ' cloud-pin--active' : ''}`}
              style={{
                left: `${((item.lon + 180) / 360) * 100}%`,
                top: `${((84 - item.lat) / 146) * 100}%`,
              }}
              accessibleName={`Explore ${item.name}`}
              title={`${item.name} · ${[...new Set(item.regions.map((r) => r.city))].join(', ')}`}
              design="Transparent"
              onClick={() => setArea(item.name)}
            />
          ))}
        </div>
        <div className="cloud-legend">
          <span>{rollout ? 'Planned provider' : 'At least one match'}</span>
          <span>{rollout ? 'Outside first rollout' : 'No match'}</span>
          <span>Approximate locations</span>
        </div>
      </div>
      <div className="cloud-area">
        <Field label="Map Area" htmlFor="cloud-area">
          <Select
            id="cloud-area"
            accessibleName="Map Area"
            value={active.name}
            options={areas.map((item) => ({
              label: item.name,
              value: item.name,
              additionalText: item.highlight
                ? rollout
                  ? 'Planned'
                  : 'Match'
                : '—',
            }))}
            onChange={setArea}
          />
        </Field>
        {target && <Link onClick={() => apply(null)}>Use All Providers</Link>}
      </div>
      <div className="cloud-selection">
        <strong>Choose a Cluster Region</strong>
        <div className="caption" role="status">
          {rollout
            ? explanation.waf
            : 'Choose a row to apply. Your estimate and pool settings stay intact.'}
        </div>
      </div>
      <div className="ui5-content-density-compact">
        <ListChoice
          accessibleName="Cluster Region"
          navigates
          value={
            active.regions.find((item) => item.region === target?.region)
              ?.region ?? null
          }
          options={active.regions.map((item) => ({
            value: item.region,
            label: `${item.city} · ${providerNames[item.plan]} · ${item.region}`,
            description: item.text,
            icon: item.matches
              ? 'accept'
              : item.planned
                ? 'history'
                : 'message-warning',
          }))}
          onChange={(value) => {
            const next = active.regions.find((item) => item.region === value);
            if (next) apply({ plan: next.plan, region: next.region });
          }}
        />
      </div>
    </div>
  );
}

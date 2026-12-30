import { ANCHORS } from '../anchors';
import { useEffect, useRef } from 'react';
import { useAtomValue, useSetAtom } from 'jotai';
import { Tag } from '@ui5/webcomponents-react/Tag';
import { Title } from '@ui5/webcomponents-react/Title';
import SegmentedChoice from '../../ui/fields/SegmentedChoice';
import {
  networkLimits,
  networkPreviewAtom,
  previewNetworkAtom,
} from '../../state/architecture';
import Select from '../../ui/fields/Select';
import {
  addRedisAtom,
  MAX_REDIS_INSTANCES,
  redisInstancesState,
  removeRedisAtom,
  updateRedisAtom,
} from '../../state/additionalConfig/redisState';
import {
  isRedisTier,
  redisFormula,
  redisInstanceLabel,
  redisSizeForTier,
  redisTierOptionsAtom,
} from '../../state/additionalConfig/redisTiers';
import { timeConsumptionState } from '../../state/additionalConfig/timeConsumptionState';
import { applyConversionRateState } from '../../state/additionalConfig/applyConversionRateState';
import { costPrecisionAtom } from '../../state/displaySettings';
import { additionalCostsAtom, redisCostsAtom } from '../../state/costState';
import { formatCurrency, formatNumber } from '../../utils/format';
import scrollToElement from '../../utils/scrollTo';
import Field from '../common/Field';
import HelpLink from '../common/HelpLink';
import { ItemGroup, ItemList, ItemRow } from '../common/ItemGroup';
import NumberInput from '../common/NumberInput';
import {
  NETWORK_IDENTITY,
  REDIS_IDENTITY,
} from '../../state/breakdown/kindIdentity';
import KindBadge from '../common/KindBadge';
import Section from '../common/Section';
import { useOpenSettings } from '../Settings/SettingsDialog';
import Link from '../../ui/actions/Link';
import './ServicesSection.css';

const ADD_ID = 'redis-add';
const selectId = (index: number) => `redis-${index}-tier`;

const networkServices = [
  {
    key: 'waf',
    name: 'Web Application Firewall (WAF)',
    label: 'WAF Policies',
    detail: 'policies for incoming web traffic',
  },
  {
    key: 'peering',
    name: 'VPC Peering',
    label: 'VPC Peerings',
    detail: 'connections to other virtual private clouds',
  },
] as const;
const choices = [
  { value: 'off', label: 'Off' },
  { value: 'on', label: 'On' },
];

function NetworkServices() {
  const openSettings = useOpenSettings();
  const preview = useAtomValue(networkPreviewAtom);
  const update = useSetAtom(previewNetworkAtom);
  return networkServices.map(({ key, name, label, detail }) => {
    const { enabled, count } = preview[key];
    const max = networkLimits[key].MaxItems;
    const id = `${key}-count`;
    return (
      <section className="network-service" key={key} aria-label={name}>
        <div className="network-service-header">
          <KindBadge {...NETWORK_IDENTITY[key]} />
          <div>
            <div className="network-service-title">
              <Title level="H4" size="H6" wrappingType="Normal">
                {name}
              </Title>
              <Tag design="Set2" colorScheme="4" hideStateIcon>
                Free
              </Tag>
            </div>
            <p className="caption">
              Try up to {formatNumber(max)} {detail}.
              {key === 'waf' && (
                <>
                  {' '}
                  Planned first on AWS.{' '}
                  <Link
                    accessibleName="View WAF Rollout"
                    onClick={() => openSettings('cloud', 'waf')}
                  >
                    View Rollout
                  </Link>
                </>
              )}
            </p>
          </div>
          <SegmentedChoice
            accessibleName={name}
            options={choices}
            value={enabled ? 'on' : 'off'}
            onChange={(value) => update(key, value === 'on')}
          />
        </div>
        {enabled && (
          <Field
            className="network-quantity"
            label={label}
            htmlFor={id}
            note={
              <>
                <span className="network-usage" aria-hidden="true">
                  {Array.from({ length: max }, (_, i) => (
                    <span key={i} data-used={i < count} />
                  ))}
                </span>
                <span aria-live="polite">
                  {formatNumber(count)} of {formatNumber(max)}
                  {count === max && ' · Limit reached'}
                </span>
              </>
            }
          >
            <NumberInput
              id={id}
              min={1}
              max={max}
              step={1}
              centered
              value={count}
              setValue={(value) => update(key, value)}
            />
          </Field>
        )}
      </section>
    );
  });
}

export default function ServicesSection() {
  const instances = useAtomValue(redisInstancesState);
  const options = useAtomValue(redisTierOptionsAtom)
    .filter(({ key }) => isRedisTier(key))
    .map(({ key, additionalText }) => ({
      value: key,
      label: key,
      additionalText,
    }));
  const costs = useAtomValue(redisCostsAtom);
  const hours = useAtomValue(timeConsumptionState);
  const rate = useAtomValue(applyConversionRateState);
  const precision = useAtomValue(costPrecisionAtom);
  const subtotal = useAtomValue(additionalCostsAtom);
  const add = useSetAtom(addRedisAtom);
  const update = useSetAtom(updateRedisAtom);
  const remove = useSetAtom(removeRedisAtom);
  const money = (cu: number) => formatCurrency(cu * rate, precision);

  // As in Storage: a new cache's tier gets the focus, and after Remove the
  // next cache, or Add when the last one went.
  const focusAfter = useRef<{ id: string } | { index: number } | null>(null);
  useEffect(() => {
    const target = focusAfter.current;
    if (!target) return;
    focusAfter.current = null;
    const index =
      'id' in target
        ? instances.findIndex((instance) => instance.id === target.id)
        : Math.min(target.index, instances.length - 1);
    const id = index >= 0 ? selectId(index) : ADD_ID;
    scrollToElement(id);
    document.getElementById(id)?.focus({ preventScroll: true });
  }, [instances]);

  return (
    <Section
      id={ANCHORS.services}
      title="Additional Services"
      subtotal={subtotal}
      optional
    >
      <NetworkServices />
      <p className="section-description">
        Only existing clusters with Kyma&apos;s legacy Redis cache need the
        estimate below. For new clusters, use the separately billed Redis
        service on SAP BTP.
      </p>
      <ItemGroup
        id="redis-caches"
        title="Redis Cache Provisioned by Kyma (Legacy)"
        identity={REDIS_IDENTITY}
        summary="One row per cache, billed by its tier"
        description={
          <>
            Each tier has a fixed size and is priced like storage, by size,
            without rounding up to blocks.{' '}
            <HelpLink docKey="redis">Redis tiers</HelpLink>
          </>
        }
        cost={instances.length > 1 ? money(subtotal) : undefined}
        addLabel="Add Redis Cache"
        addId={ADD_ID}
        canAdd={instances.length < MAX_REDIS_INSTANCES}
        limitNote={`Up to ${MAX_REDIS_INSTANCES} in this estimate.`}
        onAdd={() => {
          const id = crypto.randomUUID();
          focusAfter.current = { id };
          add(id);
        }}
        emptyText="No Redis cache provisioned by Kyma."
        empty={instances.length === 0}
      >
        <ItemList>
          {instances.map((instance, index) => {
            const label = redisInstanceLabel(index, instances.length);
            const formula = redisFormula(
              instance.storageGib,
              hours,
              costs[index] ?? 0,
              label,
            );
            return (
              <ItemRow
                key={instance.id}
                label={`Cache ${index + 1}`}
                htmlFor={selectId(index)}
                control={
                  <Select
                    id={selectId(index)}
                    accessibleName={`${label} Tier`}
                    value={instance.tier}
                    options={options}
                    onChange={(value) => {
                      const size = redisSizeForTier(value);
                      if (size && isRedisTier(size.tier))
                        update({ id: instance.id, size });
                    }}
                  />
                }
                detail={formula?.expression}
                cost={money(costs[index] ?? 0)}
                removeName={`Remove ${label}`}
                onRemove={() => {
                  focusAfter.current = { index };
                  remove(instance.id);
                }}
              />
            );
          })}
        </ItemList>
      </ItemGroup>
    </Section>
  );
}

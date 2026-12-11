import { useAtom, useAtomValue } from 'jotai';
import { Option, Select } from '@ui5/webcomponents-react';
import config from '../../config.json';
import { redisState } from '../../state/additionalConfig/redisState';
import { timeConsumptionState } from '../../state/additionalConfig/timeConsumptionState';
import { additionalCostsAtom } from '../../state/costState';
import calculateAdditionalCosts from '../../calculatorFunctions/additionalConfig/calculateAdditionalCosts';
import { STORAGE_BLOCK_HOURLY_RATE } from '../../calculatorFunctions/rates';
import { STORAGE_BLOCK_SIZE_GIB } from '../../calculatorFunctions/storageCosts/storageBlocks';
import { formatCU, formatNumber } from '../../utils/format';
import Field from '../common/Field';
import Formula from '../common/Formula';
import HelpLink from '../common/HelpLink';
import Section from '../common/Section';
import './ServicesSection.css';

const tiers = config.RedisCosts.Tiers;

export default function ServicesSection() {
  const [redis, setRedis] = useAtom(redisState);
  const hours = useAtomValue(timeConsumptionState);
  const subtotal = useAtomValue(additionalCostsAtom);
  const blocks = redis.storageGib / STORAGE_BLOCK_SIZE_GIB;

  return (
    <Section
      id="services-section"
      title="Additional Services"
      description={
        <>
          Only for clusters that already use Kyma&apos;s own Redis cache, a
          temporary offering. For anything new, use the Redis service on SAP
          BTP, which is billed separately.
        </>
      }
      subtotal={subtotal}
      optional
    >
      <Field
        label="Redis Cache Provisioned by Kyma (Legacy)"
        htmlFor="redis-select"
      >
        <div className="services-control">
          <Select
            id="redis-select"
            className="redis-select"
            value={redis.tier}
            onChange={(event) => {
              const tier = tiers.find(
                ({ key }) => key === event.detail.selectedOption.value,
              );
              if (tier)
                setRedis({ tier: tier.key, storageGib: tier.storageGib });
            }}
          >
            {tiers.map(({ key, storageGib }) => (
              <Option
                key={key}
                value={key}
                additionalText={
                  storageGib
                    ? `${storageGib} GiB · ${formatCU(calculateAdditionalCosts({ redisStorageGib: storageGib, timeConsumption: hours }))}`
                    : undefined
                }
              >
                {key === 'None' ? 'Not using it' : key}
              </Option>
            ))}
          </Select>
          <HelpLink docKey="redis">Redis tiers</HelpLink>
        </div>
      </Field>
      {redis.storageGib > 0 && (
        <Formula
          lines={[
            {
              label: 'Redis',
              expression: `${redis.storageGib} GiB ÷ ${STORAGE_BLOCK_SIZE_GIB} = ${formatNumber(blocks, 2)} blocks × ${formatNumber(STORAGE_BLOCK_HOURLY_RATE)} CU/h × ${hours} h`,
              result: subtotal,
            },
          ]}
        />
      )}
    </Section>
  );
}

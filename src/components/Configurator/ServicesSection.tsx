import { ANCHORS } from '../anchors';
import { useAtom, useAtomValue } from 'jotai';
import { Option, Select } from '@ui5/webcomponents-react';
import { redisState } from '../../state/additionalConfig/redisState';
import {
  redisFormulaAtom,
  redisSizeForTier,
  redisTierOptionsAtom,
} from '../../state/additionalConfig/redisTiers';
import { additionalCostsAtom } from '../../state/costState';
import Field from '../common/Field';
import Formula from '../common/Formula';
import HelpLink from '../common/HelpLink';
import Section from '../common/Section';
import './ServicesSection.css';

export default function ServicesSection() {
  const [redis, setRedis] = useAtom(redisState);
  const options = useAtomValue(redisTierOptionsAtom);
  const formula = useAtomValue(redisFormulaAtom);
  const subtotal = useAtomValue(additionalCostsAtom);

  return (
    <Section
      id={ANCHORS.services}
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
              const size = redisSizeForTier(event.detail.selectedOption.value);
              if (size) setRedis(size);
            }}
          >
            {options.map(({ key, additionalText }) => (
              <Option key={key} value={key} additionalText={additionalText}>
                {key === 'None' ? 'Not using it' : key}
              </Option>
            ))}
          </Select>
          <HelpLink docKey="redis">Redis tiers</HelpLink>
        </div>
      </Field>
      {formula && <Formula lines={[formula]} />}
    </Section>
  );
}

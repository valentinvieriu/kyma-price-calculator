import { ANCHORS } from '../anchors';
import { useAtom, useAtomValue } from 'jotai';
import Select from '../../ui/fields/Select';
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

const label = 'Redis Cache Provisioned by Kyma (Legacy)';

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
      <Field label={label} htmlFor="redis-select">
        <div className="kpc-inline">
          <Select
            id="redis-select"
            className="redis-select"
            accessibleName={label}
            value={redis.tier}
            options={options.map(({ key, additionalText }) => ({
              value: key,
              label: key === 'None' ? 'Not using it' : key,
              additionalText,
            }))}
            onChange={(value) => {
              const size = redisSizeForTier(value);
              if (size) setRedis(size);
            }}
          />
          <HelpLink docKey="redis">Redis tiers</HelpLink>
        </div>
      </Field>
      {formula && <Formula lines={[formula]} />}
    </Section>
  );
}

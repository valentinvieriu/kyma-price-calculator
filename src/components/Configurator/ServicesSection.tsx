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
import { STORAGE_BLOCK_SIZE_GIB } from '../../calculatorFunctions/storageCosts/storageBlocks';
import { BLOCK_RATE_LABEL } from '../../calculatorFunctions/storageCosts/storageRowView';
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
      title="Additional services"
      subtitle="Managed services are priced by their provisioned size."
      subtotal={subtotal}
      optional
    >
      <Field
        label="Cloud-managed Redis cache"
        htmlFor="redis-select"
        hint={`A Redis instance managed by your cloud provider, provisioned with the Cloud Manager module. Priced like storage: the tier size in ${STORAGE_BLOCK_SIZE_GIB} GiB blocks at ${BLOCK_RATE_LABEL} per block.`}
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
                {key}
              </Option>
            ))}
          </Select>
          <HelpLink docKey="redis" subtle>
            Redis tiers
          </HelpLink>
        </div>
      </Field>
      {formula && <Formula lines={[formula]} />}
    </Section>
  );
}

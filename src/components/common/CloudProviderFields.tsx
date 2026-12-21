import { useAtomValue, useSetAtom } from 'jotai';
import { PROVISIONING_PLANS } from '../../state/nodes/provisioningPlans';
import {
  cloudProviderAtom,
  provisioningTargetAtom,
  setClusterRegionAtom,
} from '../../state/nodes/provisioningState';
import Select from '../../ui/fields/Select';
import Field from './Field';
import HelpLink from './HelpLink';
import './Provisioning.css';

const providers = [
  { value: 'all', label: 'All Providers', additionalText: 'Estimate only' },
  ...PROVISIONING_PLANS,
];

export default function CloudProviderFields() {
  const target = useAtomValue(provisioningTargetAtom);
  const setProvider = useSetAtom(cloudProviderAtom);
  const setRegion = useSetAtom(setClusterRegionAtom);
  const plan = PROVISIONING_PLANS.find(({ value }) => value === target?.plan);
  return (
    <>
      <Field
        label="Cloud Provider"
        htmlFor="provision-plan"
        hint={
          <>
            Choose the provider for your Kyma plan to see available machines and
            processors. See SAP’s{' '}
            <HelpLink docKey="machine-types">base pool machines</HelpLink> and{' '}
            <HelpLink docKey="additional-machine-types">
              additional pool machines
            </HelpLink>
            .
          </>
        }
      >
        <Select
          id="provision-plan"
          accessibleName="Cloud Provider"
          value={target?.plan ?? 'all'}
          options={providers}
          onChange={(value) => {
            if (value === 'all') return setProvider(null);
            const next = PROVISIONING_PLANS.find(
              (item) => item.value === value,
            );
            if (next) setProvider(next.value);
          }}
        />
      </Field>
      <Field
        label="Cluster Region"
        htmlFor="provision-region"
        hint={
          <>
            Match the region to your subaccount. Availability varies across{' '}
            <HelpLink docKey="regions">Kyma regions</HelpLink>.
          </>
        }
      >
        <Select
          id="provision-region"
          accessibleName="Cluster Region"
          value={target?.region ?? null}
          placeholder="Choose a provider first"
          disabled={!target}
          options={
            plan?.regions.map((value) => ({ value, label: value })) ?? []
          }
          onChange={setRegion}
        />
      </Field>
    </>
  );
}

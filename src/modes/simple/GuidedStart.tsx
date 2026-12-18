import { useAtomValue, useSetAtom } from 'jotai';
import { chooseOriginAtom } from './guidedActions';
import { MessageStrip, Text, Title } from '@ui5/webcomponents-react';
import ListChoice from '../../ui/fields/ListChoice';
import { clusterReservedGib } from '../../calculatorFunctions/sizing/planCluster';
import {
  configSnapshotAtom,
  DEFAULT_SNAPSHOT,
} from '../../state/configSnapshot';
import { totalCostsAtom } from '../../state/costState';
import { costPrecisionAtom } from '../../state/displaySettings';
import { billingPeriodAtom } from '../../state/additionalConfig/billingPeriodState';
import { formatCurrency, formatNumber, plural } from '../../utils/format';
import ClusterPicture from '../../components/Cluster/ClusterPicture';
import {
  GuidedOrigin,
  guidedPlan,
  sameCluster,
  startingAnswers,
} from './guidedState';

const STARTING_POINTS: {
  value: GuidedOrigin;
  icon: string;
  label: string;
  description: string;
}[] = [
  {
    value: 'cloud-foundry',
    icon: 'journey-arrive',
    label: 'I run applications on Cloud Foundry',
    description:
      'Paste your manifest or cf apps output, or list them by hand. We size a Kyma cluster for them.',
  },
  {
    value: 'new',
    icon: 'lightbulb',
    label: 'I am planning something new',
    description: 'Start from a rough idea of what you will run.',
  },
];

const example = startingAnswers('cloud-foundry');
const examplePlan = guidedPlan(example);
const exampleInstances = example.apps.reduce(
  (sum, app) => sum + app.instances,
  0,
);
const exampleReserved = clusterReservedGib(examplePlan.nodes, example.modules);

// A direct Guided link can arrive without a workload choice.
// Keep any linked configuration intact until a workload is chosen.
export function GuidedStart() {
  const chooseOrigin = useSetAtom(chooseOriginAtom);
  const snapshot = useAtomValue(configSnapshotAtom);
  const total = useAtomValue(totalCostsAtom);
  const precision = useAtomValue(costPrecisionAtom);
  const period = useAtomValue(billingPeriodAtom);
  const hasEstimate = !sameCluster(snapshot, DEFAULT_SNAPSHOT);

  return (
    <div className="guided-fields">
      <Title level="H2" size="H4" wrappingType="Normal">
        Which Kyma cluster do your applications need?
      </Title>
      <Text className="guided-help">
        Tell us what you run on Cloud Foundry or what you plan to run. We’ll
        show how your applications could fit on Kyma and estimate the cost.
      </Text>
      <ListChoice
        accessibleName="Starting point"
        navigates
        options={STARTING_POINTS}
        value={null}
        onChange={chooseOrigin}
      />
      {hasEstimate && (
        <MessageStrip design="Information" hideCloseButton>
          You already have an estimate of {formatCurrency(total.CC, precision)}{' '}
          per {period.unit}. Starting here replaces it. You can restore it with
          your browser’s Back button.
        </MessageStrip>
      )}
    </div>
  );
}

// Preview the example layout until a workload has been chosen.
export function ExamplePreview() {
  return (
    <div className="guided-estimate">
      <Title level="H2" size="H5">
        Example Layout
      </Title>
      <ClusterPicture
        plan={examplePlan}
        names={example.apps.map(({ name }) => name)}
      />
      <p className="guided-estimate-note">
        Each box represents one node. The {plural(exampleInstances, 'instance')}{' '}
        request {formatNumber(examplePlan.usedGib, 2)} GiB. Kyma and the system
        need about {formatNumber(exampleReserved, 2)} GiB.
      </p>
    </div>
  );
}

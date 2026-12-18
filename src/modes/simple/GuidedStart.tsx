import { useAtomValue, useSetAtom } from 'jotai';
import { MessageStrip, Text, Title } from '@ui5/webcomponents-react';
import Link from '../../ui/actions/Link';
import ListChoice from '../../ui/fields/ListChoice';
import config from '../../config.json';
import calculateNodeConfigCosts from '../../calculatorFunctions/nodeConfigCosts/calculateNodeConfigCosts';
import { clusterReservedGib } from '../../calculatorFunctions/sizing/planCluster';
import {
  configSnapshotAtom,
  DEFAULT_SNAPSHOT,
} from '../../state/configSnapshot';
import { totalCostsAtom } from '../../state/costState';
import { costPrecisionAtom } from '../../state/displaySettings';
import { billingPeriodAtom } from '../../state/additionalConfig/billingPeriodState';
import { modeAtom } from '../../state/modeState';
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

// What the example applications would cost, to show what an estimate looks
// like before anything is entered.
const example = startingAnswers('cloud-foundry');
export const examplePlan = guidedPlan(example);
const exampleInstances = example.apps.reduce(
  (sum, app) => sum + app.instances,
  0,
);
const exampleReserved = clusterReservedGib(examplePlan.nodes, example.modules);
export const examplePrice =
  calculateNodeConfigCosts({
    timeConsumption: config.TimeConsumption.Default,
    computeUnits: examplePlan.vmSize.computeUnits,
    nodes: examplePlan.nodes,
    machineTypeFactor: 1,
  }) * config.ConversionRate.Default;

// Step 1 of the wizard: the question, and the two ways to answer it. Nothing
// is configured until an answer is picked, so an estimate made elsewhere is
// never replaced without being asked.
export function StartingPointStep({
  origin,
  onPick,
}: {
  // The chosen starting point, none before an answer.
  origin: GuidedOrigin | null;
  onPick: (origin: GuidedOrigin) => void;
}) {
  const setMode = useSetAtom(modeAtom);
  const snapshot = useAtomValue(configSnapshotAtom);
  const total = useAtomValue(totalCostsAtom);
  const precision = useAtomValue(costPrecisionAtom);
  const period = useAtomValue(billingPeriodAtom);
  const hasEstimate =
    origin === null && !sameCluster(snapshot, DEFAULT_SNAPSHOT);

  return (
    <div className="guided-step">
      <Title level="H2" size="H4" wrappingType="Normal">
        Which Kyma cluster do your applications need?
      </Title>
      <Text className="guided-help">
        Tell us what you run on Cloud Foundry or what you plan to run. We’ll
        show how your applications could fit on Kyma and estimate the cost.
      </Text>
      <ListChoice
        accessibleName="Starting point"
        navigates={origin === null}
        options={STARTING_POINTS}
        value={origin}
        onChange={onPick}
      />
      {hasEstimate && (
        <MessageStrip design="Information" hideCloseButton>
          You already have an estimate of {formatCurrency(total.CC, precision)}{' '}
          per {period.unit}. Starting here replaces it.{' '}
          <Link onClick={() => setMode('advanced')}>
            Keep it and open Advanced
          </Link>
        </MessageStrip>
      )}
    </div>
  );
}

// A sample of the answer before anything is entered, so the reader sees what
// the steps lead to.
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

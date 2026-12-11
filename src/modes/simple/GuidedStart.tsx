import { useAtomValue, useSetAtom } from 'jotai';
import {
  Link,
  List,
  ListItemStandard,
  MessageStrip,
  Text,
  Title,
} from '@ui5/webcomponents-react';
import config from '../../config.json';
import calculateNodeConfigCosts from '../../calculatorFunctions/nodeConfigCosts/calculateNodeConfigCosts';
import {
  configSnapshotAtom,
  isDefaultSnapshot,
} from '../../state/configSnapshot';
import { totalCostsAtom } from '../../state/costState';
import { billingPeriodAtom } from '../../state/additionalConfig/billingPeriodState';
import { modeAtom } from '../../state/modeState';
import { formatCurrency } from '../../utils/format';
import ClusterPicture from '../../components/Cluster/ClusterPicture';
import {
  EXAMPLE_APPS,
  GuidedOrigin,
  guidedPlan,
  startingAnswers,
} from './guidedState';

const STARTING_POINTS: {
  origin: GuidedOrigin;
  icon: string;
  title: string;
  text: string;
}[] = [
  {
    origin: 'cloud-foundry',
    icon: 'journey-arrive',
    title: 'I run applications on Cloud Foundry',
    text: 'Paste your manifest or cf apps output, or list them by hand. We size a Kyma cluster for them.',
  },
  {
    origin: 'new',
    icon: 'lightbulb',
    title: 'I am planning something new',
    text: 'Start from a rough idea of what you will run.',
  },
];

// What the example applications would cost, to show what an estimate looks
// like before anything is entered.
export const examplePlan = guidedPlan(startingAnswers('cloud-foundry'));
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
  const period = useAtomValue(billingPeriodAtom);
  const hasEstimate = origin === null && !isDefaultSnapshot(snapshot);

  return (
    <div className="guided-step">
      <Title level="H2" size="H4" wrappingType="Normal">
        Which Kyma cluster do your applications need?
      </Title>
      <Text className="guided-help">
        Tell us what you run on Cloud Foundry, or what you plan to run. You get
        the cluster it needs, drawn to scale, and what it costs per month.
      </Text>
      <List
        className="guided-list-choice"
        selectionMode="Single"
        separators="Inner"
        accessibleName="Starting point"
        onSelectionChange={(event) => {
          const value = (event.detail.selectedItems[0] as HTMLElement)?.dataset
            .value as GuidedOrigin | undefined;
          if (value && value !== origin) onPick(value);
        }}
      >
        {STARTING_POINTS.map(({ origin: value, icon, title, text }) => (
          <ListItemStandard
            key={value}
            data-value={value}
            icon={icon}
            description={text}
            wrappingType="Normal"
            selected={origin === value}
          >
            {title}
          </ListItemStandard>
        ))}
      </List>
      {hasEstimate && (
        <MessageStrip design="Information" hideCloseButton>
          You already have an estimate of {formatCurrency(total.CC)} per{' '}
          {period.unit}. Starting here replaces it.{' '}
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
    <div className="guided-estimate guided-preview" aria-hidden="true">
      <Title level="H2" size="H5">
        Example Layout
      </Title>
      <ClusterPicture
        size="compact"
        plan={examplePlan}
        names={EXAMPLE_APPS['cloud-foundry'].map(({ name }) => name)}
      />
      <span className="guided-preview-caption">
        Three applications, six instances, placed on the machines they need.
      </span>
    </div>
  );
}

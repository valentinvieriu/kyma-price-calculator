import { useMemo, useState } from 'react';
import { useAtom, useAtomValue, useSetAtom } from 'jotai';
import { Card } from '@ui5/webcomponents-react/Card';
import { CardHeader } from '@ui5/webcomponents-react/CardHeader';
import { DynamicPage } from '@ui5/webcomponents-react/DynamicPage';
import { List } from '@ui5/webcomponents-react/List';
import { ListItemStandard } from '@ui5/webcomponents-react/ListItemStandard';
import { MessageStrip } from '@ui5/webcomponents-react/MessageStrip';
import { Title } from '@ui5/webcomponents-react/Title';
import Field from '../../components/common/Field';
import FloorplanFrame from '../../components/PageLayout/FloorplanFrame';
import RadioChoice from '../../ui/fields/RadioChoice';
import Select from '../../ui/fields/Select';
import Button from '../../ui/actions/Button';
import { modeAtom } from '../../state/modeState';
import {
  provisioningTargetAtom,
  regionsAtom,
} from '../../state/nodes/provisioningState';
import { PROVISIONING_PLANS } from '../../state/nodes/provisioningPlans';
import { cloudAreas, providerNames } from '../../state/nodes/cloudRegions';
import { useDocumentTitle } from '../../utils/documentTitle';
import { formatNumber, plural } from '../../utils/format';
import { memoryLabel } from '../simple/guidedChoices';
import { applyDescriptionToAdvancedAtom } from '../simple/guidedActions';
import {
  KYMA_BASE,
  guidedPlan,
  startingAnswers,
  type Priority,
} from '../simple/guidedState';
import { suggestApplications } from '../simple/suggestApplications';
import DescriptionField from './DescriptionField';
import './Home.css';

// The vendor is a short choice; the exact region refines in Advanced where the
// map and availability checks live. "Decide later" keeps the cluster unpinned.
const providerOptions = [
  { value: 'all', label: 'Decide later' },
  ...PROVISIONING_PLANS.map((plan) => ({
    value: plan.value,
    label: providerNames[plan.value],
  })),
];

const regionsFor = (plan: string) =>
  cloudAreas
    .flatMap((area) => area.regions)
    .filter((region) => region.plan === plan)
    .map((region) => ({
      value: region.region,
      label: `${region.city} · ${region.region}`,
    }));

export default function Home() {
  const [text, setText] = useState('');
  const [priority, setPriority] = useState<Priority>('cost');
  const setMode = useSetAtom(modeAtom);
  const applyDescription = useSetAtom(applyDescriptionToAdvancedAtom);
  // The chosen vendor lives in the shared store, so Advanced opens pinned to it.
  const [target, setTarget] = useAtom(provisioningTargetAtom);
  const remembered = useAtomValue(regionsAtom);

  const chooseProvider = (value: string) => {
    if (value === 'all') {
      setTarget(null);
      return;
    }
    const plan = PROVISIONING_PLANS.find((item) => item.value === value);
    if (!plan) return;
    setTarget({
      plan: plan.value,
      region: remembered[plan.value] ?? plan.regions[0],
    });
  };

  const preview = useMemo(() => suggestApplications(text), [text]);
  const changes = preview?.changes;

  // Peak demand is detected from the description; users tune it later in Advanced.
  const plans = useMemo(() => {
    if (!changes?.apps.length) return null;
    const base = {
      ...startingAnswers('cloud-foundry'),
      ...changes,
      sizing: 'apps' as const,
    };
    return {
      cost: guidedPlan({ ...base, priority: 'cost' }),
      resilience: guidedPlan({ ...base, priority: 'resilience' }),
    };
  }, [changes]);

  const plan = plans?.[priority] ?? null;

  useDocumentTitle('Kyma Configurator');

  function nodeRange(p: ReturnType<typeof guidedPlan>, type: Priority) {
    const range =
      p.peak.nodes > p.nodes
        ? `${formatNumber(p.nodes)}–${formatNumber(p.peak.nodes)}`
        : formatNumber(p.nodes);
    return type === 'resilience'
      ? `${formatNumber(KYMA_BASE.nodes)} base + ${range} app nodes`
      : `${range} shared nodes`;
  }

  return (
    <FloorplanFrame>
      <DynamicPage hidePinButton>
        <div className="home">
          <header className="home-heading">
            <Title level="H1" size="H3" wrappingType="Normal">
              Configure and Estimate the Cost of Your Kyma Cluster
            </Title>
          </header>

          <div className="home-cards">
            <Card header={<CardHeader titleText="Application Description" />}>
              <DescriptionField value={text} onChange={setText} />
            </Card>

            {preview?.warnings.map((warning) => (
              <MessageStrip
                key={warning}
                design={changes?.apps.length ? 'Critical' : 'Negative'}
                hideCloseButton
              >
                {warning}
              </MessageStrip>
            ))}

            {preview && changes && changes.apps.length > 0 && plans && plan && (
              <Card
                header={
                  <CardHeader
                    titleText="Your Cluster"
                    subtitleText={
                      preview.title +
                      ' · ' +
                      plural(changes.apps.length, 'application') +
                      (changes.loadPercent !== undefined
                        ? ` · ${Math.round(changes.loadPercent)}% load`
                        : '')
                    }
                  />
                }
              >
                <div className="home-cluster-body">
                  <List
                    className="home-detected"
                    separators="Inner"
                    accessibleName="Detected applications"
                    role="status"
                  >
                    {changes.apps.map((app, index) => (
                      <ListItemStandard
                        key={index}
                        type="Inactive"
                        text={
                          app.name +
                          (app.instances > 1
                            ? ` × ${formatNumber(app.instances)}`
                            : '')
                        }
                        additionalText={`${formatNumber(app.vcpus!, 3)} vCPU · ${memoryLabel(app.memoryMb)}`}
                      />
                    ))}
                  </List>
                  <Field label="Optimize for">
                    <RadioChoice
                      className="home-priority-cards"
                      accessibleName="Optimize for"
                      value={priority}
                      onChange={setPriority}
                      options={[
                        {
                          value: 'cost',
                          label: 'Lower Cost',
                          content: (
                            <span className="home-priority-label">
                              <strong>Lower Cost</strong>
                              <span>
                                Your apps share the cluster's nodes and scale up
                                only at busy times.
                              </span>
                              <span className="home-priority-nodes">
                                {nodeRange(plans.cost, 'cost')}
                              </span>
                            </span>
                          ),
                        },
                        {
                          value: 'resilience',
                          label: 'Higher Resilience',
                          content: (
                            <span className="home-priority-label">
                              <strong>Higher Resilience</strong>
                              <span>
                                Your apps get dedicated nodes across 3
                                locations, so they stay up if one fails.
                              </span>
                              <span className="home-priority-nodes">
                                {nodeRange(plans.resilience, 'resilience')}
                              </span>
                            </span>
                          ),
                        },
                      ]}
                    />
                  </Field>
                  <Field label="Where it runs">
                    <div className="home-location">
                      <Select
                        accessibleName="Cloud provider"
                        value={target?.plan ?? 'all'}
                        options={providerOptions}
                        onChange={chooseProvider}
                      />
                      {target && (
                        <Select
                          accessibleName="Region"
                          value={target.region}
                          options={regionsFor(target.plan)}
                          onChange={(region) =>
                            setTarget({ plan: target.plan, region })
                          }
                        />
                      )}
                    </div>
                  </Field>
                  {/* Team note - remove once we decide. Not exposed to agents. */}
                  <MessageStrip
                    design="Information"
                    hideCloseButton
                    data-agent-hidden
                  >
                    Note from Vicky (not final): I&apos;m not sure the provider
                    picker belongs here. I&apos;ll have to think about it more.
                  </MessageStrip>
                </div>
              </Card>
            )}
          </div>

          <div className="home-ctas">
            <Button
              design="Emphasized"
              disabled={!changes?.apps.length}
              onClick={() => {
                if (changes && preview)
                  applyDescription({
                    changes,
                    preview,
                    text,
                    priority,
                  });
              }}
            >
              Start with This Setup
            </Button>
            <Button design="Transparent" onClick={() => setMode('advanced')}>
              Start from Scratch
            </Button>
          </div>

          <footer className="home-footer">
            Suggestions are computed locally - no data leaves your device.
          </footer>
        </div>
      </DynamicPage>
    </FloorplanFrame>
  );
}

import { type CSSProperties, useState } from 'react';
import { Title } from '@ui5/webcomponents-react';
import { Card } from '@ui5/webcomponents-react/Card';
import { CardHeader } from '@ui5/webcomponents-react/CardHeader';
import { useAtomValue, useSetAtom } from 'jotai';
import Button from '../../ui/actions/Button';
import Link from '../../ui/actions/Link';
import Dialog from '../../ui/overlays/Dialog';
import ComparisonBar from '../../ui/charts/ComparisonBar';
import { EstimateOutput } from '../../ui/EstimateOutput';
import config from '../../config.json';
import { costLineGroupsAtom } from '../../state/breakdown/costLines';
import {
  availableCpu,
  type ClusterPlan,
} from '../../calculatorFunctions/sizing/planCluster';
import { provisioningTargetAtom } from '../../state/nodes/provisioningState';
import { zoneSupport } from '../../state/nodes/provisioningPlans';
import HelpLink from '../../components/common/HelpLink';
import { clusterResources } from '../../calculatorFunctions/resources/calculateResources';
import { applyConversionRateState } from '../../state/additionalConfig/applyConversionRateState';
import { EditPricingButton } from '../../components/Settings/PricingAssumptions';
import { modeAtom } from '../../state/modeState';
import { billingPeriodAtom } from '../../state/additionalConfig/billingPeriodState';
import { costPrecisionAtom } from '../../state/displaySettings';
import HeaderKpi from '../../components/PageLayout/HeaderKpi';
import {
  canScaleAtom,
  costRangeAtom,
  machineSetupsAtom,
  totalCostsAtom,
} from '../../state/costState';
import {
  formatCU,
  formatEstimate,
  formatCurrency,
  formatNumber,
  plural,
} from '../../utils/format';
import CopyCuButton from '../../components/Summary/CopyCuButton';
import ClusterPicture from '../../components/Cluster/ClusterPicture';
import ClusterWhy from './ClusterWhy';
import { calculationViewAtom } from '../../state/breakdown/calculationView';
import {
  type GuidedAnswers,
  guidedInSyncAtom,
  backingServicesNote,
  workloadDemand,
  guidedVolumes,
  guidedPeakNodes,
  guidedPlanAtom,
} from './guidedState';

const CHARGE_LABELS: Record<string, string> = {
  'Base Pool': 'Shared nodes',
  'Base Pool Scale-Out': 'Extra nodes at busy times',
  'Persistent Volumes': 'Storage',
};

const DEDICATED_LABELS: Record<string, string> = {
  ...CHARGE_LABELS,
  'Base Pool': 'Kyma base nodes',
  'Additional Pool 1': 'Dedicated app nodes',
  'Additional Pool 1 Scale-Out': 'Extra app nodes at busy times',
};

function ResourceUse({
  plan,
  answers,
}: {
  plan: ClusterPlan;
  answers: GuidedAnswers;
}) {
  const demand = workloadDemand(answers);
  const metrics = [
    ...(answers.apps.every((app) => app.vcpus !== undefined)
      ? [
          {
            label: 'CPU',
            unit: 'vCPU',
            used: demand.vcpus,
            available: availableCpu(plan.vcpus),
          },
        ]
      : []),
    {
      label: 'Memory',
      unit: 'GiB',
      used: plan.usedGib,
      available: plan.allocatableGib * plan.nodes - plan.servicesGib,
    },
  ];
  return (
    <div
      className="guided-resources"
      role="group"
      aria-label="Application resources at normal load"
    >
      {metrics.map(({ label, unit, used, available }) => (
        <ComparisonBar
          key={label}
          value={used}
          max={available}
          label={
            <span className="guided-resource-label">
              {label}
              <span>
                {formatNumber(used, 3)} of {formatNumber(available, 2)} {unit}
              </span>
            </span>
          }
        />
      ))}
    </div>
  );
}

function useGuidedCost() {
  const total = useAtomValue(totalCostsAtom);
  const precision = useAtomValue(costPrecisionAtom);
  const period = useAtomValue(billingPeriodAtom);
  const canScale = useAtomValue(canScaleAtom);
  const range = useAtomValue(costRangeAtom);
  const inSync = useAtomValue(guidedInSyncAtom);
  const { rateLabel } = useAtomValue(calculationViewAtom);
  const label = 'Estimated Cost';
  return {
    total,
    precision,
    period,
    canScale,
    range,
    inSync,
    rateLabel,
    estimate: formatEstimate(
      label,
      total,
      period.unit,
      precision,
      canScale ? range : undefined,
    ),
  };
}

function AdvancedButton() {
  const setMode = useSetAtom(modeAtom);
  return (
    <Button
      className="guided-handoff"
      design="Transparent"
      endIcon="arrow-right"
      onClick={() => setMode('advanced')}
    >
      Fine-Tune in Advanced
    </Button>
  );
}

export function CompactEstimate({ answers }: { answers: GuidedAnswers }) {
  const [open, setOpen] = useState(false);
  const { estimate, total, period, precision } = useGuidedCost();
  return (
    <div className="guided-estimate-head">
      <EstimateOutput aria-label="Current estimate" value={estimate}>
        <span className="visually-hidden">{estimate}</span>
        <Link
          accessibleName="Your Estimate"
          className="guided-price"
          onClick={() => setOpen(true)}
        >
          <strong>{formatCurrency(total.CC, precision)}</strong> per{' '}
          {period.unit} · View Details
        </Link>
      </EstimateOutput>
      <AdvancedButton />
      <Dialog
        open={open}
        initialFocus="guided-estimate-close"
        headerText="Your Estimate"
        onClose={() => setOpen(false)}
      >
        <GuidedEstimate answers={answers} embedded />
      </Dialog>
    </div>
  );
}

export default function GuidedEstimate({
  answers,
  embedded = false,
}: {
  answers: GuidedAnswers;
  embedded?: boolean;
}) {
  const plan = useAtomValue(guidedPlanAtom);
  const {
    inSync,
    total,
    period,
    range,
    canScale,
    estimate,
    precision,
    rateLabel,
  } = useGuidedCost();
  const groups = useAtomValue(costLineGroupsAtom);
  const machines = useAtomValue(machineSetupsAtom);
  const target = useAtomValue(provisioningTargetAtom);
  const rate = useAtomValue(applyConversionRateState);
  const resources = clusterResources(machines);

  const peak = plan ? guidedPeakNodes(answers, plan) : 0;
  const parts = groups.flatMap(({ lines }) => lines);
  const spread = answers.priority === 'resilience';
  const zones = zoneSupport(machines.at(-1)!, target);
  const showZones = spread && (zones === 'three' || zones === 'unspecified');
  const labels: Record<string, string> = inSync
    ? spread
      ? DEDICATED_LABELS
      : CHARGE_LABELS
    : {};
  const demand = workloadDemand(answers);
  const names =
    answers.sizing === 'total'
      ? ['Your applications']
      : answers.apps.map(({ name }, index) => name || `App ${index + 1}`);

  return (
    <Card
      className={`guided-estimate${embedded ? ' guided-estimate--embedded' : ''}`}
      accessibleName="Estimated Cost"
      header={embedded ? undefined : <CardHeader titleText="Estimated Cost" />}
    >
      <section className="guided-estimate-body" aria-label="Your estimate">
        <div className="guided-estimate-head">
          <HeaderKpi
            hero
            id="guided-total"
            estimate={estimate}
            value={formatCurrency(total.CC, precision)}
            caption={`per ${period.unit} · ${formatCU(total.CU, precision)} · ${rateLabel}`}
            captionAction={
              <>
                <CopyCuButton cu={total.CU} />
                <EditPricingButton />
              </>
            }
            note={
              canScale
                ? `Between ${formatCurrency(range.min.CC, precision)} and ${formatCurrency(range.max.CC, precision)}, depending on load`
                : undefined
            }
          />
        </div>

        {plan && inSync ? (
          <div className="guided-estimate-cluster">
            {spread && (
              <div className="guided-base">
                <strong>Kyma Base Pool</strong>
                <span>
                  {plural(machines[0].minAutoscaler, 'node')} ×{' '}
                  {formatNumber(machines[0].VMSize.memoryGib)} GiB
                </span>
              </div>
            )}
            {plan.fits && answers.sizing === 'apps' && (
              <ResourceUse plan={plan} answers={answers} />
            )}
            <ClusterPicture
              plan={plan}
              names={names}
              peakNodes={peak}
              showZones={showZones}
            />
            {!plan.fits && (
              <p className="guided-estimate-note">
                This is more than one cluster holds. A cluster has at most{' '}
                {config.nodeConfig.AutoScalerMin.Max} machines. The estimate
                shows the largest one.
              </p>
            )}
            {plan.fits && !plan.peak.fits && (
              <p className="guided-estimate-note" role="status">
                Peak demand exceeds this pool’s capacity. The estimate stops at{' '}
                {plural(peak, 'node')} in this pool.
              </p>
            )}
            {spread && (
              <p className="guided-estimate-note">
                {showZones
                  ? 'Application pool across 3 zones (HA). App nodes are spread across three zones in one region.'
                  : 'Application pool. Three-zone support needs verification for the selected location and machine.'}{' '}
                Assign your apps to this pool and spread their replicas across
                zones when deploying.
                {guidedVolumes(answers).length > 0 &&
                  ' Storage is counted once per app. Plan data replication separately.'}{' '}
                <HelpLink docKey="availability-zones">
                  Availability zones
                </HelpLink>
              </p>
            )}
          </div>
        ) : (
          <div className="guided-estimate-cluster">
            <Title level="H2" size="H5">
              Estimate from Advanced
            </Title>
            <p className="guided-estimate-note">
              {plural(resources.nodes, 'machine')} ·{' '}
              {formatNumber(resources.vcpus)} vCPU ·{' '}
              {formatNumber(resources.memoryGib)} GiB RAM, as configured in
              Advanced.
            </p>
          </div>
        )}

        {parts.length > 0 && (
          <div className="guided-split">
            {parts.length > 1 && (
              <div className="guided-split-bar" aria-hidden="true">
                {parts.map(({ text, cu, color }) => (
                  <span
                    key={text}
                    style={
                      { flexGrow: cu, '--dot-color': color } as CSSProperties
                    }
                  />
                ))}
              </div>
            )}
            <dl className="guided-split-lines">
              {parts.map(({ text, formula, cu, color }) => (
                <div key={text}>
                  <dt>
                    <span
                      className="guided-dot"
                      style={{ '--dot-color': color } as CSSProperties}
                    />
                    <span>
                      {labels[text] ?? text}
                      <span className="guided-estimate-note">{formula}</span>
                    </span>
                  </dt>
                  <dd>{formatCurrency(cu * rate, precision)}</dd>
                </div>
              ))}
            </dl>
          </div>
        )}
        {!embedded && (
          <div className="guided-estimate-footer">
            <AdvancedButton />
          </div>
        )}
      </section>
      {plan && inSync && (
        <div className="guided-estimate-notes">
          <ClusterWhy
            plan={plan}
            modules={answers.modules}
            cpu={demand.vcpus > 0 && answers.sizing === 'apps'}
            note={`${backingServicesNote(answers.services)} Network egress and support are excluded.`}
          />
        </div>
      )}
    </Card>
  );
}

import { type CSSProperties, useState } from 'react';
import { Title } from '@ui5/webcomponents-react';
import { useAtomValue, useSetAtom } from 'jotai';
import Button from '../../ui/actions/Button';
import Link from '../../ui/actions/Link';
import Dialog from '../../ui/overlays/Dialog';
import { EstimateOutput } from '../../ui/EstimateOutput';
import config from '../../config.json';
import { costCategoriesAtom } from '../../state/breakdown/costCategories';
import HelpLink from '../../components/common/HelpLink';
import { clusterResources } from '../../calculatorFunctions/resources/calculateResources';
import { applyConversionRateState } from '../../state/additionalConfig/applyConversionRateState';
import PricingAssumptions from '../../components/Settings/PricingAssumptions';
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
import {
  type GuidedAnswers,
  guidedInSyncAtom,
  backingServicesNote,
  guidedPeakNodes,
  guidedPlanAtom,
  isUntouched,
} from './guidedState';

const CATEGORY_LABELS: Record<string, string> = {
  'nodes-cost': 'Machines (Worker Nodes)',
  'storage-cost': 'Storage',
  'additional-cost': 'Redis Cache',
};

function useGuidedCost(answers: GuidedAnswers) {
  const total = useAtomValue(totalCostsAtom);
  const precision = useAtomValue(costPrecisionAtom);
  const period = useAtomValue(billingPeriodAtom);
  const canScale = useAtomValue(canScaleAtom);
  const range = useAtomValue(costRangeAtom);
  const inSync = useAtomValue(guidedInSyncAtom);
  const label =
    inSync && isUntouched(answers) ? 'Example Cost' : 'Estimated Cost';
  return {
    total,
    precision,
    period,
    canScale,
    range,
    inSync,
    label,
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
  const { estimate, total, period, precision } = useGuidedCost(answers);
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
          {period.unit}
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
  const { inSync, total, period, range, canScale, label, estimate, precision } =
    useGuidedCost(answers);
  const categories = useAtomValue(costCategoriesAtom);
  const machines = useAtomValue(machineSetupsAtom);
  const rate = useAtomValue(applyConversionRateState);
  const resources = clusterResources(machines);

  const peak = plan ? guidedPeakNodes(answers, plan) : 0;
  const parts = categories.filter(({ cu }) => cu > 0);
  const names =
    answers.sizing === 'total'
      ? ['Your applications']
      : answers.apps.map(({ name }, index) => name || `App ${index + 1}`);

  return (
    <section
      className={`guided-estimate${embedded ? ' guided-estimate--embedded' : ''}`}
      aria-label="Your estimate"
    >
      <div className="guided-estimate-head">
        <HeaderKpi
          hero
          id="guided-total"
          label={label}
          estimate={estimate}
          value={formatCurrency(total.CC, precision)}
          caption={`per ${period.unit} · ${formatCU(total.CU, precision)}`}
          captionAction={<CopyCuButton cu={total.CU} />}
          note={
            canScale
              ? `Between ${formatCurrency(range.min.CC, precision)} and ${formatCurrency(range.max.CC, precision)}, depending on load`
              : undefined
          }
        >
          <PricingAssumptions />
        </HeaderKpi>
      </div>

      {plan && inSync ? (
        <div className="guided-estimate-cluster">
          {!embedded && (
            <Title level="H2" size="H5">
              {isUntouched(answers) ? 'Example Layout' : 'Estimated Layout'}
            </Title>
          )}
          <ClusterPicture plan={plan} names={names} peakNodes={peak} />
          <p className="guided-estimate-note">
            {plan.fits ? (
              <>
                {answers.sizing === 'total'
                  ? `We assume the ${formatNumber(plan.usedGib, 2)} GiB your applications need can be split evenly across the nodes.`
                  : `Your applications request ${formatNumber(plan.usedGib, 2)} GiB in total. Each instance must fit on one node. Several instances can share a node.`}{' '}
                <HelpLink docKey="module-sizing">Module Sizing</HelpLink>
              </>
            ) : (
              <>
                This is more than one cluster holds: a cluster has at most{' '}
                {config.nodeConfig.AutoScalerMin.Max} machines. The estimate
                shows the largest one.
              </>
            )}
          </p>
          <ClusterWhy plan={plan} modules={answers.modules} />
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

      {parts.length > 1 && (
        <div className="guided-split">
          <div className="guided-split-bar" aria-hidden="true">
            {parts.map(({ id, cu, color }) => (
              <span
                key={id}
                style={{ flexGrow: cu, '--dot-color': color } as CSSProperties}
              />
            ))}
          </div>
          <dl className="guided-split-lines">
            {parts.map(({ id, cu, color }) => (
              <div key={id}>
                <dt>
                  <span
                    className="guided-dot"
                    style={{ '--dot-color': color } as CSSProperties}
                  />
                  {CATEGORY_LABELS[id]}
                </dt>
                <dd>{formatCurrency(cu * rate, precision)}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
      <p className="guided-estimate-note">
        {backingServicesNote(answers.services)} Network egress and support are
        excluded.
      </p>
      {!embedded && (
        <div className="guided-estimate-footer">
          <AdvancedButton />
        </div>
      )}
    </section>
  );
}

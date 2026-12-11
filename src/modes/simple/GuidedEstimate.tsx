import { CSSProperties } from 'react';
import { Title } from '@ui5/webcomponents-react';
import { useAtomValue } from 'jotai';
import config from '../../config.json';
import { costCategoriesAtom } from '../../state/breakdown/costCategories';
import HelpLink from '../../components/common/HelpLink';
import { clusterResources } from '../../calculatorFunctions/resources/calculateResources';
import { applyConversionRateState } from '../../state/additionalConfig/applyConversionRateState';
import { MONTHLY_HOURS } from '../../utils/billingPeriod';
import { billingPeriodAtom } from '../../state/additionalConfig/billingPeriodState';
import { timeConsumptionState } from '../../state/additionalConfig/timeConsumptionState';
import HeaderKpi from '../../components/PageLayout/HeaderKpi';
import {
  canScaleAtom,
  costRangeAtom,
  machineSetupsAtom,
  totalCostsAtom,
} from '../../state/costState';
import {
  formatCU,
  formatCurrency,
  formatNumber,
  plural,
} from '../../utils/format';
import CopyCuButton from '../../components/Summary/CopyCuButton';
import ClusterPicture from '../../components/Cluster/ClusterPicture';
import ClusterWhy from './ClusterWhy';
import {
  GuidedAnswers,
  backingServicesNote,
  guidedInSyncAtom,
  guidedPeakNodes,
  guidedPlanAtom,
  isUntouched,
} from './guidedState';

export const ESTIMATE_ID = 'guided-estimate';

const CATEGORY_LABELS: Record<string, string> = {
  'nodes-cost': 'Machines (Worker Nodes)',
  'storage-cost': 'Storage',
  'additional-cost': 'Redis Cache',
};

// The answer to "what cluster do I need": the cluster drawn to scale, then
// the price it comes with and what the price is made of. Prices come from the
// configuration itself, so they stay true when it was changed outside this mode.
export default function GuidedEstimate({
  answers,
  showUnpriced = true,
  embedded = false,
}: {
  answers: GuidedAnswers;
  // The result view lists what is not included in a card of its own, and the
  // card beside the questions is too short for it: only the estimate dialog of
  // a narrow screen says it here.
  showUnpriced?: boolean;
  // Inside a dialog that has its own title and surface: no card of its own.
  embedded?: boolean;
}) {
  const plan = useAtomValue(guidedPlanAtom);
  const inSync = useAtomValue(guidedInSyncAtom);
  const categories = useAtomValue(costCategoriesAtom);
  const machines = useAtomValue(machineSetupsAtom);
  const rate = useAtomValue(applyConversionRateState);
  const hours = useAtomValue(timeConsumptionState);
  const period = useAtomValue(billingPeriodAtom);
  const total = useAtomValue(totalCostsAtom);
  const range = useAtomValue(costRangeAtom);
  const canScale = useAtomValue(canScaleAtom);
  const resources = clusterResources(machines);

  const peak = plan ? guidedPeakNodes(answers, plan) : 0;
  const parts = categories.filter(({ cu }) => cu > 0);
  const names =
    answers.sizing === 'total'
      ? ['Your applications']
      : answers.apps.map(({ name }, index) => name || `App ${index + 1}`);

  return (
    <section
      id={ESTIMATE_ID}
      className={`guided-estimate${embedded ? ' guided-estimate--embedded' : ''}`}
      aria-label="Your estimate"
    >
      <HeaderKpi
        hero
        id="guided-total"
        label={isUntouched(answers) ? 'Example Cost' : 'Estimated Cost'}
        value={formatCurrency(total.CC)}
        caption={`per ${period.unit} · ${formatCU(total.CU)}`}
        captionAction={<CopyCuButton cu={total.CU} />}
        note={
          canScale
            ? `Between ${formatCurrency(range.min.CC)} and ${formatCurrency(range.max.CC)}, depending on load`
            : undefined
        }
      />

      {plan && inSync ? (
        <div className="guided-estimate-cluster">
          {!embedded && (
            <Title level="H2" size="H5">
              {isUntouched(answers) ? 'Example Layout' : 'Cluster Layout'}
            </Title>
          )}
          <ClusterPicture
            size="compact"
            plan={plan}
            names={names}
            peakNodes={peak}
          />
          <p className="guided-estimate-note">
            {plan.fits ? (
              <>
                Your applications ask for {formatNumber(plan.usedGib, 2)} GiB.
                Kubernetes, the system and Kyma&apos;s modules need a share of
                every machine too.{' '}
                {plan.nodes === config.nodeConfig.AutoScalerMin.Min &&
                  `${config.nodeConfig.AutoScalerMin.Min} machines is the minimum, for high availability. `}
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

      <div className="guided-split">
        {parts.length > 1 && (
          <>
            <div className="guided-split-bar" aria-hidden="true">
              {parts.map(({ id, cu, color }) => (
                <span
                  key={id}
                  style={
                    { flexGrow: cu, '--dot-color': color } as CSSProperties
                  }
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
                  <dd>{formatCurrency(cu * rate)}</dd>
                </div>
              ))}
            </dl>
          </>
        )}
        <p className="guided-estimate-note">
          {hours === MONTHLY_HOURS
            ? `Running all month (${hours} hours)`
            : `Running ${hours} hours`}{' '}
          at {formatCurrency(rate)} per Capacity Unit.
        </p>
        {showUnpriced && (
          <p className="guided-estimate-note">
            {backingServicesNote(answers.services)}
          </p>
        )}
      </div>
    </section>
  );
}

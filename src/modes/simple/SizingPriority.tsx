import { atom, createStore, useAtomValue } from 'jotai';
import { billingPeriodAtom } from '../../state/additionalConfig/billingPeriodState';
import { timeConsumptionState } from '../../state/additionalConfig/timeConsumptionState';
import { applyConversionRateState } from '../../state/additionalConfig/applyConversionRateState';
import { configSnapshotAtom } from '../../state/configSnapshot';
import { totalCostsAtom } from '../../state/costState';
import { costPrecisionAtom } from '../../state/displaySettings';
import RadioChoice from '../../ui/fields/RadioChoice';
import { formatCurrency, formatNumber } from '../../utils/format';
import {
  KYMA_BASE,
  guidedAnswersAtom,
  guidedPlan,
  guidedSnapshot,
  withPriority,
  type Priority,
} from './guidedState';

const priorities = [
  { value: 'cost', label: 'Lower Cost' },
  { value: 'resilience', label: 'Higher Resilience' },
] as const;

// Price the alternatives through the same configuration and billing atoms
// without writing a preview to the live estimate or its URL.
const comparisonAtom = atom((get) => {
  const answers = get(guidedAnswersAtom);
  if (!answers || answers.sizing !== 'apps') return [];
  const hoursPerMonth = get(timeConsumptionState);
  const conversionRate = get(applyConversionRateState);
  return priorities.map((choice) => {
    const option = withPriority(answers, choice.value);
    const plan = guidedPlan(option);
    const preview = createStore();
    const snapshot = guidedSnapshot(option, plan);
    preview.set(configSnapshotAtom, {
      ...snapshot,
      hoursPerMonth,
      conversionRate,
    });
    return {
      ...choice,
      modules: option.modules,
      nodes: plan.nodes,
      max: snapshot.pools.at(-1)!.maxNodes,
      fits: plan.fits && plan.peak.fits,
      price: preview.get(totalCostsAtom).CC,
    };
  });
});

export default function SizingPriority({
  onChange,
}: {
  onChange: (choice: Priority) => void;
}) {
  const answers = useAtomValue(guidedAnswersAtom);
  const options = useAtomValue(comparisonAtom);
  const { unit } = useAtomValue(billingPeriodAtom);
  const precision = useAtomValue(costPrecisionAtom);
  if (!answers || !options.length) return null;
  const [cost, resilience] = options;
  const difference = resilience.price - cost.price;
  return (
    <>
      <RadioChoice
        className="guided-priorities"
        accessibleName="Sizing priority"
        value={answers.priority ?? null}
        onChange={onChange}
        options={options.map(
          ({ value, label, modules, nodes, max, fits, price }) => ({
            value,
            label,
            content: (
              <span className="guided-priority">
                <strong>{label}</strong>
                <span>
                  {value === 'cost'
                    ? 'Share the base nodes with Kyma. Use spare capacity first, then add nodes at busy times.'
                    : 'Give apps their own pool across 3 zones. Plan for a running instance in each zone.'}
                </span>
                <span className="guided-priority-size">
                  {value === 'resilience' &&
                    `${formatNumber(KYMA_BASE.nodes)} base + `}
                  {max > nodes && `${formatNumber(nodes)}–`}
                  {formatNumber(max)} {value === 'cost' ? 'shared' : 'app'}{' '}
                  nodes
                </span>
                <span>
                  {modules === 'minimal'
                    ? 'SAP BTP Operator only'
                    : 'Operator, Istio and API Gateway'}
                </span>
                <strong>
                  {fits
                    ? `${formatCurrency(price, precision)} per ${unit}`
                    : 'Exceeds cluster capacity'}
                </strong>
              </span>
            ),
          }),
        )}
      />
      {cost.fits && resilience.fits && (
        <p className="guided-help">
          {difference === 0
            ? 'The two layouts cost the same for this workload.'
            : `Dedicated app nodes cost about ${formatCurrency(Math.abs(difference), precision)} ${difference > 0 ? 'more' : 'less'} per ${unit} overall.`}{' '}
          The price depends on the nodes running in both pools. There’s no
          separate fee for zones.
        </p>
      )}
    </>
  );
}

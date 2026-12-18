import {
  nodeHourlyRate,
  STORAGE_BLOCK_HOURLY_RATE,
} from '../../calculatorFunctions/rates';
import { STORAGE_BLOCK_SIZE_GIB } from '../../calculatorFunctions/storageCosts/storageBlocks';
import config from '../../config.json';
import { CostLineGroup, poolName } from '../../state/breakdown/costLines';
import { LinkProblem } from '../../state/modeState';
import { MachineSetup } from '../../state/nodes/machineSetupState';
import { describeBillingPeriod } from '../../utils/billingPeriod';
import {
  type CostPrecision,
  DEFAULT_PRECISION,
  formatCU,
  formatCurrency,
  formatNumber,
  formatPercent,
} from '../../utils/format';
import { checkDiffers, Statement } from './statement';

export const PROBLEMS: Record<LinkProblem, string> = {
  missing: 'This link does not say what to explain.',
  invalid: 'This link cannot be read.',
  unsupported: 'This link was made for a newer version of the explanation.',
};

// What each group of charges pays for, to finish "88 % of this pays for …".
export const PAYS_FOR: Record<CostLineGroup['id'], string> = {
  'nodes-cost': 'the nodes your cluster runs',
  'storage-cost': 'storage',
  'additional-cost': 'the Redis cache',
};

// What the figure of a bill is called when the bill is not charged what
// these prices add up to (or says no charge): the cost at this calculator's
// prices, never an amount billed.
export const COST_AT_CALCULATOR_PRICES = 'Cost at Calculator Prices';

export const statementPrecision = (
  source: Statement['source'],
  preference: CostPrecision = DEFAULT_PRECISION,
) => (source === 'usage' ? 'full' : preference);

// Keeps a figure and its unit on one line when a heading wraps.
const unbroken = (text: string) => text.replaceAll(' ', '\u00a0');

export const groupCU = ({ lines }: CostLineGroup) =>
  lines.reduce((sum, { cu }) => sum + cu, 0);

export interface HeadlineFigures {
  // "88 %" of the cost pays for ...
  share: string;
  paysFor: string;
  // What nodes added by the autoscaler account for; null when none.
  scaleOut: string | null;
  // The price per Capacity Unit and what it saves; null at list price.
  discount: { rate: string; saving: string } | null;
}

// The cost in a few sentences: what most of it pays for, and what moves it.
// Null when nothing is charged.
export function headlineFigures(
  { source, groups, totalCU, rate }: Statement,
  preference?: CostPrecision,
): HeadlineFigures | null {
  if (totalCU <= 0) return null;
  const precision = statementPrecision(source, preference);
  const biggest = groups.reduce((a, b) => (groupCU(b) > groupCU(a) ? b : a));
  const scaleOut = groups
    .flatMap(({ lines }) => lines)
    .filter((line) => line.scaleOut)
    .reduce((sum, { cu }) => sum + cu, 0);
  return {
    share: formatPercent(groupCU(biggest) / totalCU),
    paysFor: PAYS_FOR[biggest.id],
    scaleOut: scaleOut > 0 ? formatCurrency(scaleOut * rate, precision) : null,
    discount:
      rate < 1
        ? {
            rate: formatCurrency(rate, 'full'),
            saving: formatCurrency(totalCU * (1 - rate), precision),
          }
        : null,
  };
}

export interface CalculationRow {
  operator?: string;
  label: string;
  value: string;
  result?: boolean;
}

// The total as a calculation. An estimate multiplies an hourly usage by the
// hours; a bill starts from the metered usage.
export function calculationRows({
  source,
  hours,
  rate,
  totalCU,
  check,
}: Statement): {
  lead: string;
  rows: CalculationRow[];
} {
  const rateValue = `${formatCurrency(rate, 'full')}/CU`;
  const total = formatCurrency(totalCU * rate, 'full');

  if (source === 'usage') {
    return {
      lead: 'Everything is metered in Capacity Units (CU), hour by hour, and added up over the billing period.',
      rows: [
        { label: 'Metered Usage', value: formatCU(totalCU, 'full') },
        { operator: '×', label: 'Conversion Rate', value: rateValue },
        {
          operator: '=',
          label:
            check && !checkDiffers(check)
              ? 'Amount Billed'
              : COST_AT_CALCULATOR_PRICES,
          value: total,
          result: true,
        },
      ],
    };
  }

  const running = hours ?? config.TimeConsumption.Default;
  const period = describeBillingPeriod(running);
  return {
    lead: 'Everything is metered hourly in Capacity Units (CU), starting when your Kyma environment is created.',
    rows: [
      {
        label: 'Your Cluster, per Hour',
        // Hourly prices are multiples of 0.12, 0.02 and 0.000625 CU, so six
        // decimals show them exactly and the rows multiply out to the total.
        value: `${formatNumber(totalCU / running, 6)} CU/h`,
      },
      { operator: '×', label: period.hoursRowLabel, value: `${running} h` },
      {
        operator: '=',
        label: period.usageRowLabel,
        value: formatCU(totalCU, 'full'),
      },
      { operator: '×', label: 'Conversion Rate', value: rateValue },
      {
        operator: '=',
        label: period.costRowLabel,
        value: total,
        result: true,
      },
    ],
  };
}

export interface ChargeLineView {
  key: string;
  text: string;
  description: string;
  formula: string;
  note?: string;
  amount: string;
  cu: string;
  share: string;
  // The share bar's width, as a percentage of its track.
  barWidth: number;
}

export interface ChargeGroupView {
  id: string;
  color: string;
  heading: string;
  lines: ChargeLineView[];
}

// Every charge with the arithmetic behind it, the largest group first;
// groups without a charge are only named.
export function chargeGroups(
  { source, groups, totalCU, rate }: Statement,
  preference?: CostPrecision,
): {
  used: ChargeGroupView[];
  unused: string[];
} {
  const precision = statementPrecision(source, preference);
  const share = (cu: number) => (totalCU > 0 ? cu / totalCU : 0);
  const amount = (cu: number) => formatCurrency(cu * rate, precision);
  const used = groups
    .filter(({ lines }) => lines.length > 0)
    .toSorted((a, b) => groupCU(b) - groupCU(a))
    .map((group) => ({
      id: group.id,
      color: group.color,
      heading: `${group.header} · ${unbroken(amount(groupCU(group)))} · ${unbroken(formatCU(groupCU(group), precision))} · ${unbroken(`${formatPercent(share(groupCU(group)))} of the total`)}`,
      lines: group.lines.map(
        ({ text, description, formula, note, cu }): ChargeLineView => ({
          key: `${group.id}-${text}`,
          text,
          description,
          formula,
          note,
          amount: amount(cu),
          cu: formatCU(cu, precision),
          share: formatPercent(share(cu)),
          barWidth: share(cu) * 100,
        }),
      ),
    }));
  const unused = groups
    .filter(({ lines }) => lines.length === 0)
    .map(({ header }) => header.toLowerCase());
  return { used, unused };
}

// Why the prices here do not add up to what the billing service charged.
export function mismatchText({
  chargedCU,
  difference,
}: NonNullable<Statement['check']>) {
  const ours = chargedCU + difference;
  return `The billing service charged ${formatCU(chargedCU, 'full')}, ${formatCU(Math.abs(difference), 'full')} ${difference < 0 ? 'more' : 'less'} than this calculator's prices add up to. The charges below explain ${formatCU(ours, 'full')}.`;
}

// The state of the statement, for the answer card.
export function statementStatus({ source, check, rate }: Statement): {
  state: 'Information' | 'Critical' | 'Positive';
  text: string;
} {
  if (source === 'estimate')
    return { state: 'Information', text: 'Estimate, not an invoice' };
  if (!check)
    return { state: 'Information', text: 'No charged amount to compare' };
  if (!checkDiffers(check))
    return { state: 'Positive', text: 'Matches the amount charged' };
  const { difference } = check;
  return {
    state: 'Critical',
    text: `${formatCurrency(Math.abs(difference) * rate, 'full')} ${difference < 0 ? 'less' : 'more'} than charged`,
  };
}

export interface UnitPrice {
  what: string;
  detail: string;
  price: string;
}

// What changing the cluster by one step would add: the prices behind the
// charges, per billing period at this cluster's hours and price per unit.
export function unitPrices(
  machines: MachineSetup[],
  hours: number,
  rate: number,
  totalCC: number,
  precision?: CostPrecision,
): UnitPrice[] {
  const monthly = (hourlyCU: number) =>
    formatCurrency(hourlyCU * hours * rate, precision);
  return [
    ...machines.map(({ VMSize, machineType }, index) => ({
      what: `One more node in ${poolName(index)}`,
      detail: `${VMSize.vcpus} vCPU · ${VMSize.memoryGib} GiB RAM`,
      price: monthly(nodeHourlyRate(VMSize.computeUnits, machineType.multiple)),
    })),
    {
      what: `${STORAGE_BLOCK_SIZE_GIB} GiB more on persistent volumes`,
      detail: 'One block',
      price: monthly(STORAGE_BLOCK_HOURLY_RATE),
    },
    {
      what: 'One hour of the whole cluster',
      detail: 'As it is configured',
      price: formatCurrency(totalCC / hours, 'full'),
    },
  ];
}

export interface StatementView {
  billed: boolean;
  // The name of the page: a bill is named after its runtime.
  title: string;
  // The line under the heading: the billing period of a bill, what an
  // estimate is.
  subline: string;
  amount: string;
  // What the hero figure is called.
  heroLabel: string;
  // Under the hero: "October 1 – 31, 2026 · 1,651.68 CU" for a bill, "per
  // month · 3,007 CU" for an estimate.
  heroCaption: string;
  // What the bill was charged, when that differs from the figure above.
  charged: { cu: string; amount: string } | null;
  mismatch: boolean;
  lineCount: number;
  hasScaleOut: boolean;
}

export function statementView(
  statement: Statement,
  preference?: CostPrecision,
): StatementView {
  const billed = statement.source === 'usage';
  const precision = statementPrecision(statement.source, preference);
  const hours = statement.hours ?? config.TimeConsumption.Default;
  const mismatch = !!statement.check && checkDiffers(statement.check);
  // A bill keeps its own period; an estimate follows the billing duration.
  const period = billed
    ? statement.period
    : `per ${describeBillingPeriod(hours).unit}`;
  return {
    billed,
    title: billed
      ? `Cost Statement${statement.title ? ` · ${statement.title}` : ''}`
      : 'Cost Explanation',
    subline: billed ? (statement.period ?? '') : 'Estimate, not an invoice',
    amount: formatCurrency(statement.totalCU * statement.rate, precision),
    // A bill that is not charged what these prices add up to has no amount
    // billed to show: the figure is the cost at the calculator's rates.
    heroLabel: !billed
      ? 'Estimated Cost'
      : statement.check && !mismatch
        ? 'Amount Billed'
        : COST_AT_CALCULATOR_PRICES,
    heroCaption: `${period} · ${formatCU(statement.totalCU, precision)}`,
    charged:
      mismatch && statement.check
        ? {
            cu: formatCU(statement.check.chargedCU, 'full'),
            amount: formatCurrency(
              statement.check.chargedCU * statement.rate,
              'full',
            ),
          }
        : null,
    mismatch,
    lineCount: statement.groups.reduce(
      (count, { lines }) => count + lines.length,
      0,
    ),
    hasScaleOut: statement.groups.some(({ lines }) =>
      lines.some((line) => line.scaleOut),
    ),
  };
}

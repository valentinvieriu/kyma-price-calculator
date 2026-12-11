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
  formatCost,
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
export function headlineFigures({
  groups,
  totalCU,
  rate,
}: Statement): HeadlineFigures | null {
  if (totalCU <= 0) return null;
  const biggest = groups.reduce((a, b) => (groupCU(b) > groupCU(a) ? b : a));
  const scaleOut = groups
    .flatMap(({ lines }) => lines)
    .filter((line) => line.scaleOut)
    .reduce((sum, { cu }) => sum + cu, 0);
  return {
    share: formatPercent(groupCU(biggest) / totalCU),
    paysFor: PAYS_FOR[biggest.id],
    scaleOut: scaleOut > 0 ? formatCurrency(scaleOut * rate) : null,
    discount:
      rate < 1
        ? {
            rate: formatCurrency(rate),
            saving: formatCurrency(totalCU * (1 - rate)),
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
export function calculationRows({ source, hours, rate, totalCU }: Statement): {
  lead: string;
  rows: CalculationRow[];
} {
  const rateValue = `${formatCost(rate)} ${config.CurrencyCode}/CU`;
  const total = formatCurrency(totalCU * rate);

  if (source === 'usage') {
    return {
      lead: 'Everything is metered in Capacity Units (CU), hour by hour, and added up over the billing period.',
      rows: [
        { label: 'Metered Usage', value: formatCU(totalCU) },
        { operator: '×', label: 'Conversion Rate', value: rateValue },
        { operator: '=', label: 'Amount Billed', value: total, result: true },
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
      { operator: '=', label: period.usageRowLabel, value: formatCU(totalCU) },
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
export function chargeGroups({ groups, totalCU, rate }: Statement): {
  used: ChargeGroupView[];
  unused: string[];
} {
  const share = (cu: number) => (totalCU > 0 ? cu / totalCU : 0);
  const used = groups
    .filter(({ lines }) => lines.length > 0)
    .toSorted((a, b) => groupCU(b) - groupCU(a))
    .map((group) => ({
      id: group.id,
      color: group.color,
      heading: `${group.header} · ${formatCurrency(groupCU(group) * rate)} · ${formatCU(groupCU(group))} · ${formatPercent(share(groupCU(group)))} of the total`,
      lines: group.lines.map(
        ({ text, description, formula, note, cu }): ChargeLineView => ({
          key: `${group.id}-${text}`,
          text,
          description,
          formula,
          note,
          amount: formatCurrency(cu * rate),
          cu: formatCU(cu),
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
export function mismatchText(check: NonNullable<Statement['check']>) {
  return `The billing service charged ${formatCU(check.chargedCU)}; the prices in this calculator add up to ${formatCU(check.chargedCU + check.difference)}. The explanation below uses the calculator's prices.`;
}

// The state of the statement, for the header.
export function statementStatus({ source, check }: Statement): {
  state: 'Information' | 'Critical' | 'Positive';
  text: string;
} {
  if (source === 'estimate')
    return { state: 'Information', text: 'Estimate, not an invoice' };
  if (!check)
    return { state: 'Information', text: 'Priced with calculator rates' };
  return checkDiffers(check)
    ? { state: 'Critical', text: 'Differs from the charge' }
    : { state: 'Positive', text: 'Matches the charge' };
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
): UnitPrice[] {
  const monthly = (hourlyCU: number) => formatCurrency(hourlyCU * hours * rate);
  return [
    ...machines.map(({ VMSize, machineType }, index) => ({
      what: `One more node in ${poolName(index)}`,
      detail: `${VMSize.vcpus} vCPU · ${VMSize.memoryGib} GiB RAM`,
      price: monthly(nodeHourlyRate(VMSize.computeUnits, machineType.multiple)),
    })),
    {
      what: `${STORAGE_BLOCK_SIZE_GIB} GiB more on persistent volumes`,
      detail: 'one block',
      price: monthly(STORAGE_BLOCK_HOURLY_RATE),
    },
    {
      what: 'One hour of the whole cluster',
      detail: 'as it is configured',
      price: formatCurrency(totalCC / hours),
    },
  ];
}

export interface StatementView {
  billed: boolean;
  title: string;
  amount: string;
  // " · October 1 – 31, 2026" for a bill, " per month" for an estimate.
  perPeriod: string;
  mismatch: boolean;
  // " · A – B € with autoscaling" for an estimate that can scale, else empty.
  rangeText: string;
  lineCount: number;
  hasScaleOut: boolean;
  // A bill has a status and the runtime it belongs to; an estimate only says
  // what it is, in the subtitle.
  hasHeader: boolean;
}

export function statementView(
  statement: Statement,
  canScale: boolean,
  range: { min: number; max: number },
): StatementView {
  const billed = statement.source === 'usage';
  const hours = statement.hours ?? config.TimeConsumption.Default;
  // A bill keeps its own period; an estimate follows the billing duration.
  const period = billed
    ? statement.period
    : `per ${describeBillingPeriod(hours).unit}`;
  const mismatch = !!statement.check && checkDiffers(statement.check);
  return {
    billed,
    // A bill is named after its runtime.
    title: billed
      ? `Cost Statement${statement.title ? ` · ${statement.title}` : ''}`
      : 'Cost Explanation',
    amount: formatCurrency(statement.totalCU * statement.rate),
    // The amount and its period stay in the title, also when it is snapped.
    perPeriod: billed ? ` · ${period}` : ` ${period}`,
    mismatch,
    rangeText:
      !billed && canScale
        ? ` · ${formatCost(range.min)} – ${formatCurrency(range.max)} with autoscaling`
        : '',
    lineCount: statement.groups.reduce(
      (count, { lines }) => count + lines.length,
      0,
    ),
    hasScaleOut: statement.groups.some(({ lines }) =>
      lines.some((line) => line.scaleOut),
    ),
    hasHeader: billed || mismatch,
  };
}

import { ReactNode, useMemo } from 'react';
import { useAtomValue, useSetAtom } from 'jotai';
import {
  Button,
  IllustratedMessage,
  Label,
  MessageStrip,
  ObjectPage,
  ObjectPageHeader,
  ObjectPageSection,
  ObjectStatus,
  Table,
  TableCell,
  TableGroupRow,
  TableHeaderCell,
  TableHeaderRow,
  TableRow,
  Text,
} from '@ui5/webcomponents-react';
import '@ui5/webcomponents-fiori/dist/illustrations/UnableToLoad.js';
import { describeBillingPeriod } from '../../utils/billingPeriod';
import config from '../../config.json';
import useMediaQuery from '../../components/common/useMediaQuery';
import { useDocumentTitle } from '../../utils/documentTitle';
import HeaderKpi from '../../components/PageLayout/HeaderKpi';
import FloorplanFrame from '../../components/PageLayout/FloorplanFrame';
import { ObjectPageTitleBar } from '../../components/PageLayout/PageTitle';
import { AssumptionsContent } from '../../components/PageLayout/AssumptionsPanel';
import CostRange from '../../components/Summary/CostRange';
import CostSankey from '../../components/Summary/CostSankey';
import { CostLineGroup, poolName } from '../../state/breakdown/costLines';
import HelpLink from '../../components/common/HelpLink';
import {
  nodeHourlyRate,
  STORAGE_BLOCK_HOURLY_RATE,
} from '../../calculatorFunctions/rates';
import { STORAGE_BLOCK_SIZE_GIB } from '../../calculatorFunctions/storageCosts/storageBlocks';
import { applyConversionRateState } from '../../state/additionalConfig/applyConversionRateState';
import { timeConsumptionState } from '../../state/additionalConfig/timeConsumptionState';
import {
  canScaleAtom,
  costRangeAtom,
  machineSetupsAtom,
  totalCostsAtom,
} from '../../state/costState';
import {
  explainUsageAtom,
  LinkProblem,
  linkProblemAtom,
  linkProblemDetailsAtom,
  modeAtom,
} from '../../state/modeState';
import {
  formatCost,
  formatCU,
  formatCurrency,
  formatNumber,
  formatPercent,
} from '../../utils/format';
import {
  checkDiffers,
  estimateStatementAtom,
  Statement,
  usageToStatement,
} from './statement';
import '../../components/Summary/Summary.css';
import './ExplainMode.css';

const PROBLEMS: Record<LinkProblem, string> = {
  missing: 'This link does not say what to explain.',
  invalid: 'This link cannot be read.',
  unsupported: 'This link was made for a newer version of the explanation.',
};

// What each group of charges pays for, to finish "88 % of this pays for …".
const PAYS_FOR: Record<CostLineGroup['id'], string> = {
  'nodes-cost': 'the nodes your cluster runs',
  'storage-cost': 'storage',
  'additional-cost': 'the Redis cache',
};

const groupCU = ({ lines }: CostLineGroup) =>
  lines.reduce((sum, { cu }) => sum + cu, 0);

// The cost in a few sentences: what most of it pays for, and what moves it.
function Headline({ statement }: { statement: Statement }) {
  const { groups, totalCU, rate } = statement;
  if (totalCU <= 0) return null;

  const biggest = groups.reduce((a, b) => (groupCU(b) > groupCU(a) ? b : a));
  const scaleOut = groups
    .flatMap(({ lines }) => lines)
    .filter((line) => line.scaleOut)
    .reduce((sum, { cu }) => sum + cu, 0);

  return (
    <p className="statement-lead">
      <strong>{formatPercent(groupCU(biggest) / totalCU)}</strong> of this pays
      for {PAYS_FOR[biggest.id]}.
      {scaleOut > 0 && (
        <>
          {' '}
          Nodes the autoscaler adds at busy times account for{' '}
          <strong>{formatCurrency(scaleOut * rate)}</strong>.
        </>
      )}
      {rate < 1 && (
        <>
          {' '}
          At {formatCurrency(rate)} per Capacity Unit you pay{' '}
          <strong>{formatCurrency(totalCU * (1 - rate))}</strong> less than the
          list price.
        </>
      )}
    </p>
  );
}

function Row({
  operator,
  label,
  value,
  result,
}: {
  operator?: string;
  label: string;
  value: ReactNode;
  result?: boolean;
}) {
  return (
    <div
      className={`summary-calc-row${result ? ' summary-calc-row--result' : ''}`}
    >
      <span className="summary-calc-operator" aria-hidden="true">
        {operator}
      </span>
      <span>{label}</span>
      <span className="summary-calc-value">{value}</span>
    </div>
  );
}

// The total as a calculation. An estimate multiplies an hourly usage by the
// hours; a bill starts from the metered usage.
function StatementCalculation({ statement }: { statement: Statement }) {
  const { source, hours, rate, totalCU } = statement;
  const rateValue = `${formatCost(rate)} ${config.CurrencyCode}/CU`;
  const total = formatCurrency(totalCU * rate);

  if (source === 'usage') {
    return (
      <>
        <p className="summary-calc-lead">
          Everything is metered in Capacity Units (CU), hour by hour, and added
          up over the billing period.
        </p>
        <div className="summary-calc-rows">
          <Row label="Metered Usage" value={formatCU(totalCU)} />
          <Row operator="×" label="Conversion Rate" value={rateValue} />
          <Row operator="=" label="Amount Billed" value={total} result />
        </div>
      </>
    );
  }

  const running = hours ?? config.TimeConsumption.Default;
  const period = describeBillingPeriod(running);
  return (
    <>
      <p className="summary-calc-lead">
        Everything is metered hourly in Capacity Units (CU), starting when your
        Kyma environment is created.
      </p>
      <div className="summary-calc-rows">
        <Row
          label="Your Cluster, per Hour"
          // Hourly prices are multiples of 0.12, 0.02 and 0.000625 CU, so six
          // decimals show them exactly and the rows multiply out to the total.
          value={`${formatNumber(totalCU / running, 6)} CU/h`}
        />
        <Row operator="×" label={period.hoursRowLabel} value={`${running} h`} />
        <Row
          operator="="
          label={period.usageRowLabel}
          value={formatCU(totalCU)}
        />
        <Row operator="×" label="Conversion Rate" value={rateValue} />
        <Row operator="=" label={period.costRowLabel} value={total} result />
      </div>
    </>
  );
}

// Every charge with the arithmetic behind it, the largest group first. The
// amount paid stands above the Capacity Units it comes from; the share bar
// carries the group's colour, as in the cost flow.
function Charges({ statement }: { statement: Statement }) {
  const { groups, totalCU, rate } = statement;
  const share = (cu: number) => (totalCU > 0 ? cu / totalCU : 0);
  const used = groups
    .filter(({ lines }) => lines.length > 0)
    .toSorted((a, b) => groupCU(b) - groupCU(a));
  const unused = groups.filter(({ lines }) => lines.length === 0);

  const money = (cu: number) => (
    <span className="charge-money">
      <span className="charge-amount">{formatCurrency(cu * rate)}</span>
      <span className="charge-cu">{formatCU(cu)}</span>
    </span>
  );
  const shareCell = (cu: number, color: string) => (
    <span className="charge-share">
      {formatPercent(share(cu))}
      <span className="charge-bar" aria-hidden="true">
        <span style={{ width: `${share(cu) * 100}%`, background: color }} />
      </span>
    </span>
  );

  return (
    <>
      <Table
        className="charges"
        accessibleName="Charges"
        overflowMode="Popin"
        headerRow={
          <TableHeaderRow sticky>
            <TableHeaderCell width="30%" minWidth="11rem" popinText="Charge">
              Charge
            </TableHeaderCell>
            <TableHeaderCell
              minWidth="14rem"
              importance={-1}
              popinText="Calculation"
            >
              Calculation
            </TableHeaderCell>
            <TableHeaderCell
              width="9rem"
              minWidth="7rem"
              horizontalAlign="End"
              popinText="Amount"
            >
              Amount
            </TableHeaderCell>
            <TableHeaderCell width="10rem" importance={-1} popinText="Share">
              Share
            </TableHeaderCell>
          </TableHeaderRow>
        }
      >
        {used.flatMap((group) => [
          <TableGroupRow key={group.id}>
            {`${group.header} · ${formatCurrency(groupCU(group) * rate)} · ${formatCU(groupCU(group))} · ${formatPercent(share(groupCU(group)))} of the total`}
          </TableGroupRow>,
          ...group.lines.map(({ text, description, formula, note, cu }) => (
            <TableRow key={`${group.id}-${text}`}>
              <TableCell>
                <span className="charge-what">
                  <strong>{text}</strong>
                  <span>{description}</span>
                </span>
              </TableCell>
              <TableCell>
                <span className="charge-formula">
                  {formula}
                  {note && <span className="charge-note">{note}</span>}
                </span>
              </TableCell>
              <TableCell horizontalAlign="End">{money(cu)}</TableCell>
              <TableCell>{shareCell(cu, group.color)}</TableCell>
            </TableRow>
          )),
        ])}
      </Table>
      {unused.length > 0 && (
        <p className="caption statement-foot">
          Nothing charged for:{' '}
          {unused.map(({ header }) => header.toLowerCase()).join(', ')}.
        </p>
      )}
    </>
  );
}

// Whether the prices here add up to what the billing service charged.
function ChargeMismatch({ check }: { check: NonNullable<Statement['check']> }) {
  return (
    <MessageStrip design="Critical" hideCloseButton>
      The billing service charged {formatCU(check.chargedCU)}; the prices in
      this calculator add up to {formatCU(check.chargedCU + check.difference)}.
      The explanation below uses the calculator&apos;s prices.
    </MessageStrip>
  );
}

// The state of the statement, in the header.
function StatementStatus({ statement }: { statement: Statement }) {
  const { check } = statement;
  if (statement.source === 'estimate') {
    return (
      <ObjectStatus state="Information" showDefaultIcon>
        Estimate, not an invoice
      </ObjectStatus>
    );
  }
  if (!check) {
    return (
      <ObjectStatus state="Information" showDefaultIcon>
        Priced with calculator rates
      </ObjectStatus>
    );
  }
  return checkDiffers(check) ? (
    <ObjectStatus state="Critical" showDefaultIcon>
      Differs from the charge
    </ObjectStatus>
  ) : (
    <ObjectStatus state="Positive" showDefaultIcon>
      Matches the charge
    </ObjectStatus>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="statement-fact">
      <Label>{label}</Label>
      {children}
    </div>
  );
}

// What changing the cluster by one step would add: the prices behind the
// charges, per billing period at this cluster's hours and price per unit.
function UnitPrices() {
  const machines = useAtomValue(machineSetupsAtom);
  const hours = useAtomValue(timeConsumptionState);
  const rate = useAtomValue(applyConversionRateState);
  const total = useAtomValue(totalCostsAtom);
  const monthly = (hourlyCU: number) => formatCurrency(hourlyCU * hours * rate);

  const prices = [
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
      price: formatCurrency(total.CC / hours),
    },
  ];

  return (
    <dl className="unit-prices">
      {prices.map(({ what, detail, price }) => (
        <div key={what}>
          <dt>
            {what}
            <span>{detail}</span>
          </dt>
          <dd>{price}</dd>
        </div>
      ))}
    </dl>
  );
}

// Read-only: where the cost of one configuration, or of one bill, comes
// from. Opened through a link, for example from a billing service, so
// nothing here can be edited; the way to change an estimate is to open its
// configuration in the calculator. An object page in display mode.
export default function ExplainMode() {
  // On a phone the header's collapse arrow lands on the link in the title, so
  // the link moves into the Calculation section, which it explains anyway.
  const phone = useMediaQuery('(max-width: 600px)');
  const setMode = useSetAtom(modeAtom);
  const problem = useAtomValue(linkProblemAtom);
  const details = useAtomValue(linkProblemDetailsAtom);
  const usage = useAtomValue(explainUsageAtom);
  const estimate = useAtomValue(estimateStatementAtom);
  const canScale = useAtomValue(canScaleAtom);
  const range = useAtomValue(costRangeAtom);
  const statement = useMemo(
    () => (usage ? usageToStatement(usage) : estimate),
    [usage, estimate],
  );

  // A bill is named after its runtime.
  const billed = statement.source === 'usage';
  const unitPeriod = describeBillingPeriod(
    useAtomValue(timeConsumptionState),
  ).unit;
  const title = billed
    ? `Cost Statement${statement.title ? ` · ${statement.title}` : ''}`
    : 'Cost Explanation';
  useDocumentTitle(problem ? 'Cost Explanation' : title);

  // Without a readable link there is nothing to explain; showing the
  // default cluster instead would pass for the reader's own cost.
  if (problem) {
    return (
      <FloorplanFrame>
        <ObjectPage
          titleArea={
            <ObjectPageTitleBar title="Cost Explanation" modeSwitch={false} />
          }
          placeholder={
            <div className="statement-problem">
              <IllustratedMessage
                name="UnableToLoad"
                titleText="This Link Cannot Be Opened"
                subtitleText={`${PROBLEMS[problem]} Open the link again from where you got it, or build an estimate in the calculator.`}
              >
                <Button design="Emphasized" onClick={() => setMode('simple')}>
                  Open the Calculator
                </Button>
              </IllustratedMessage>
              {details.length > 0 && (
                <div className="statement-problem-details">
                  <Label>Details for whoever created the link</Label>
                  <ul className="caption">
                    {details.map((detail) => (
                      <li key={detail}>{detail}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          }
        />
      </FloorplanFrame>
    );
  }

  const lineCount = statement.groups.reduce(
    (count, { lines }) => count + lines.length,
    0,
  );
  const hasScaleOut = statement.groups.some(({ lines }) =>
    lines.some((line) => line.scaleOut),
  );
  const hours = statement.hours ?? config.TimeConsumption.Default;
  // A bill keeps its own period; an estimate follows the billing duration.
  const period = billed
    ? statement.period
    : `per ${describeBillingPeriod(hours).unit}`;
  const facts = statement.meta;
  const mismatch = !!statement.check && checkDiffers(statement.check);
  const amount = formatCurrency(statement.totalCU * statement.rate);
  // The amount and its period stay in the title, also when it is snapped; an
  // estimate adds how far autoscaling can move it. A bill reads
  // "X € · October 1 – 31, 2026", an estimate "X € per month · A – B € with
  // autoscaling", like the other modes.
  const perPeriod = billed ? ` · ${period}` : ` ${period}`;
  const figures = (
    <>
      <strong>{amount}</strong>
      {perPeriod}
      {mismatch && ' · by calculator prices'}
      {!billed &&
        canScale &&
        ` · ${formatCost(range.min.CC)} – ${formatCurrency(range.max.CC)} with autoscaling`}
    </>
  );
  const compactFigures = (
    <>
      <strong>{amount}</strong>
      {perPeriod}
    </>
  );
  // A bill has a status and the runtime it belongs to; an estimate only says
  // what it is, in the subtitle.
  const hasHeader = billed || mismatch;

  const meteringLink = (
    <HelpLink docKey="metering">How Capacity Units are calculated</HelpLink>
  );

  return (
    <FloorplanFrame>
      <ObjectPage
        hidePinButton
        titleArea={
          <ObjectPageTitleBar
            title={title}
            figures={figures}
            compactFigures={compactFigures}
            subtitle={billed ? undefined : 'Estimate, not an invoice'}
            links={phone ? undefined : meteringLink}
            modeSwitch={false}
          />
        }
        headerArea={
          hasHeader ? (
            <ObjectPageHeader>
              <div className="statement-header">
                {statement.check && mismatch && (
                  <ChargeMismatch check={statement.check} />
                )}
                <div className="statement-header-row">
                  {mismatch && statement.check && (
                    <HeaderKpi
                      label="Charged"
                      value={formatCurrency(
                        statement.check.chargedCU * statement.rate,
                      )}
                      caption={formatCU(statement.check.chargedCU)}
                    />
                  )}
                  <Fact label="Status">
                    <StatementStatus statement={statement} />
                  </Fact>
                  {facts.map(({ label, value }) => (
                    <Fact key={label} label={label}>
                      <Text>{value}</Text>
                    </Fact>
                  ))}
                </div>
              </div>
            </ObjectPageHeader>
          ) : undefined
        }
      >
        <ObjectPageSection id="charges" titleText="Charges" hideTitleText>
          <div className="kpc-surface statement-page">
            <div className="statement-section">
              <Headline statement={statement} />
              <Charges statement={statement} />
            </div>
          </div>
        </ObjectPageSection>

        <ObjectPageSection id="calculation" titleText="Calculation">
          {phone && <p className="statement-note">{meteringLink}</p>}
          <div className="statement-page statement-pair">
            <div className="kpc-surface">
              <div className="statement-section statement-calculation">
                <StatementCalculation statement={statement} />
                {billed && (
                  <p className="caption">
                    Explained with this calculator&apos;s prices for each
                    metered quantity. Your invoice remains the reference.
                  </p>
                )}
              </div>
            </div>
            {!billed && (
              <div className="kpc-surface">
                <div className="statement-section">
                  <h3 className="statement-card-title">What One More Costs</h3>
                  <p className="statement-note">
                    Per {unitPeriod}, at this cluster&apos;s hours and price per
                    unit.
                  </p>
                  <UnitPrices />
                </div>
              </div>
            )}
          </div>
        </ObjectPageSection>

        {!billed && (
          <ObjectPageSection id="range" titleText="How Far It Can Move">
            <div className="kpc-surface statement-page">
              <div className="statement-section">
                {canScale ? (
                  <>
                    <p className="statement-note">
                      The cluster grows and shrinks with load. The cost follows,
                      between these two ends.
                    </p>
                    <CostRange readOnly />
                  </>
                ) : (
                  <p className="statement-note">
                    This cluster has a fixed size. As long as it runs, the cost
                    per hour stays the same; only the hours change the total.
                  </p>
                )}
              </div>
            </div>
          </ObjectPageSection>
        )}

        {/* One or two rectangles say nothing the charges above do not. */}
        {!billed && lineCount >= 3 && (
          <ObjectPageSection id="cost-flow" titleText="Cost Flow">
            <div className="kpc-surface statement-page">
              <div className="statement-section">
                <p className="statement-note">
                  Each charge flows into its group, the groups into the total.
                  {hasScaleOut &&
                    ' Striped bands are nodes added at busy times.'}
                </p>
                {/* The full flow needs width for its captions; phones get the
                  compact one. */}
                <div className="statement-flow-wide">
                  <CostSankey detail="full" />
                </div>
                <div className="statement-flow-narrow">
                  <CostSankey detail="compact" />
                </div>
              </div>
            </div>
          </ObjectPageSection>
        )}

        {!billed && (
          <ObjectPageSection id="assumptions" titleText="Assumptions">
            <div className="kpc-surface statement-page">
              <AssumptionsContent />
            </div>
          </ObjectPageSection>
        )}
      </ObjectPage>
    </FloorplanFrame>
  );
}

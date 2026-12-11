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
import useMediaQuery from '../../components/common/useMediaQuery';
import { useDocumentTitle } from '../../utils/documentTitle';
import HeaderKpi from '../../components/PageLayout/HeaderKpi';
import FloorplanFrame from '../../components/PageLayout/FloorplanFrame';
import { ObjectPageTitleBar } from '../../components/PageLayout/PageTitle';
import { AssumptionsContent } from '../../components/PageLayout/AssumptionsPanel';
import CostRange from '../../components/Summary/CostRange';
import CostSankey from '../../components/Summary/CostSankey';
import HelpLink from '../../components/common/HelpLink';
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
  linkProblemAtom,
  linkProblemDetailsAtom,
  modeAtom,
} from '../../state/modeState';
import { formatCU, formatCurrency } from '../../utils/format';
import {
  estimateStatementAtom,
  Statement,
  usageToStatement,
} from './statement';
import {
  calculationRows,
  chargeGroups,
  headlineFigures,
  mismatchText,
  PROBLEMS,
  statementStatus,
  statementView,
  unitPrices,
} from './explainView';
import '../../components/Summary/Summary.css';
import './ExplainMode.css';

// The cost in a few sentences: what most of it pays for, and what moves it.
function Headline({ statement }: { statement: Statement }) {
  const headline = headlineFigures(statement);
  if (!headline) return null;
  const { share, paysFor, scaleOut, discount } = headline;

  return (
    <p className="statement-lead">
      <strong>{share}</strong> of this pays for {paysFor}.
      {scaleOut && (
        <>
          {' '}
          Nodes the autoscaler adds at busy times account for{' '}
          <strong>{scaleOut}</strong>.
        </>
      )}
      {discount && (
        <>
          {' '}
          At {discount.rate} per Capacity Unit you pay{' '}
          <strong>{discount.saving}</strong> less than the list price.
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

// The total as a calculation.
function StatementCalculation({ statement }: { statement: Statement }) {
  const { lead, rows } = calculationRows(statement);
  return (
    <>
      <p className="summary-calc-lead">{lead}</p>
      <div className="summary-calc-rows">
        {rows.map((row) => (
          <Row key={row.label} {...row} />
        ))}
      </div>
    </>
  );
}

// Every charge with the arithmetic behind it, the largest group first. The
// amount paid stands above the Capacity Units it comes from; the share bar
// carries the group's colour, as in the cost flow.
function Charges({ statement }: { statement: Statement }) {
  const { used, unused } = chargeGroups(statement);

  const money = (amount: string, cu: string) => (
    <span className="charge-money">
      <span className="charge-amount">{amount}</span>
      <span className="charge-cu">{cu}</span>
    </span>
  );
  const shareCell = (share: string, width: number, color: string) => (
    <span className="charge-share">
      {share}
      <span className="charge-bar" aria-hidden="true">
        <span style={{ width: `${width}%`, background: color }} />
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
          <TableGroupRow key={group.id}>{group.heading}</TableGroupRow>,
          ...group.lines.map((line) => (
            <TableRow key={line.key}>
              <TableCell>
                <span className="charge-what">
                  <strong>{line.text}</strong>
                  <span>{line.description}</span>
                </span>
              </TableCell>
              <TableCell>
                <span className="charge-formula">
                  {line.formula}
                  {line.note && (
                    <span className="charge-note">{line.note}</span>
                  )}
                </span>
              </TableCell>
              <TableCell horizontalAlign="End">
                {money(line.amount, line.cu)}
              </TableCell>
              <TableCell>
                {shareCell(line.share, line.barWidth, group.color)}
              </TableCell>
            </TableRow>
          )),
        ])}
      </Table>
      {unused.length > 0 && (
        <p className="caption statement-foot">
          Nothing charged for: {unused.join(', ')}.
        </p>
      )}
    </>
  );
}

// Whether the prices here add up to what the billing service charged.
function ChargeMismatch({ check }: { check: NonNullable<Statement['check']> }) {
  return (
    <MessageStrip design="Critical" hideCloseButton>
      {mismatchText(check)}
    </MessageStrip>
  );
}

// The state of the statement, in the header.
function StatementStatus({ statement }: { statement: Statement }) {
  const { state, text } = statementStatus(statement);
  return (
    <ObjectStatus state={state} showDefaultIcon>
      {text}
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
  const prices = unitPrices(machines, hours, rate, total.CC);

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

  const view = statementView(statement, canScale, {
    min: range.min.CC,
    max: range.max.CC,
  });
  const { billed, title } = view;
  const unitPeriod = describeBillingPeriod(
    useAtomValue(timeConsumptionState),
  ).unit;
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

  const {
    amount,
    perPeriod,
    mismatch,
    rangeText,
    lineCount,
    hasScaleOut,
    hasHeader,
  } = view;
  const facts = statement.meta;
  // "X € · October 1 – 31, 2026" for a bill, "X € per month · A – B € with
  // autoscaling" for an estimate, like the other modes.
  const figures = (
    <>
      <strong>{amount}</strong>
      {perPeriod}
      {mismatch && ' · by calculator prices'}
      {rangeText}
    </>
  );
  const compactFigures = (
    <>
      <strong>{amount}</strong>
      {perPeriod}
    </>
  );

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

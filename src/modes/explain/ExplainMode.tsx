import { ReactNode, useLayoutEffect, useMemo, useState } from 'react';
import { useAtomValue, useSetAtom } from 'jotai';
import {
  Card,
  DynamicPage,
  IllustratedMessage,
  MessageStrip,
  ObjectStatus,
  Table,
  TableCell,
  TableGroupRow,
  TableHeaderCell,
  TableHeaderRow,
  TableRow,
  Title,
} from '@ui5/webcomponents-react';
import '@ui5/webcomponents-fiori/dist/illustrations/UnableToLoad.js';
import Button from '../../ui/actions/Button';
import { costRangeViewAtom } from '../../state/breakdown/scenarioOptions';
import { describeBillingPeriod } from '../../utils/billingPeriod';
import { useDocumentTitle } from '../../utils/documentTitle';
import CopyLinkButton from '../../components/PageLayout/CopyLinkButton';
import HeaderKpi from '../../components/PageLayout/HeaderKpi';
import FloorplanFrame from '../../components/PageLayout/FloorplanFrame';
import Section from '../../components/common/Section';
import LegalDisclaimer from '../../components/PageLayout/LegalDisclaimer';
import { AssumptionsContent } from '../../components/PageLayout/AssumptionsPanel';
import CostRange from '../../components/Summary/CostRange';
import CostSankey from '../../components/Summary/CostSankey';
import HelpLink from '../../components/common/HelpLink';
import { applyConversionRateState } from '../../state/additionalConfig/applyConversionRateState';
import { timeConsumptionState } from '../../state/additionalConfig/timeConsumptionState';
import {
  canScaleAtom,
  machineSetupsAtom,
  totalCostsAtom,
} from '../../state/costState';
import type { CostFlowInput } from '../../state/breakdown/costFlow';
import { configSnapshotAtom } from '../../state/configSnapshot';
import { costPrecisionAtom } from '../../state/displaySettings';
import {
  explainBillHasConfigAtom,
  explainUsageAtom,
  linkProblemAtom,
  linkProblemDetailsAtom,
  modeAtom,
} from '../../state/modeState';
import BillRange from './BillRangeCard';
import { billPools, billRange, billRangeView } from './billRange';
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
  statementPrecision,
  statementStatus,
  statementView,
  unitPrices,
} from './explainView';
import '../../components/Summary/Summary.css';
import './ExplainMode.css';

// The cost in a few sentences: what most of it pays for, and what moves it.
function Headline({ statement }: { statement: Statement }) {
  const headline = headlineFigures(statement, useAtomValue(costPrecisionAtom));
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
  const { used, unused } = chargeGroups(
    statement,
    useAtomValue(costPrecisionAtom),
  );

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
            <TableHeaderCell minWidth="11rem" popinText="Charge">
              Charge
            </TableHeaderCell>
            <TableHeaderCell
              width="45%"
              minWidth="14rem"
              importance={-2}
              popinText="Calculation"
            >
              Calculation
            </TableHeaderCell>
            <TableHeaderCell
              width="8rem"
              minWidth="7rem"
              horizontalAlign="End"
              popinText="Amount"
            >
              Amount
            </TableHeaderCell>
            <TableHeaderCell width="7rem" importance={-1} popinText="Share">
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
        <p className="caption">Nothing charged for: {unused.join(', ')}.</p>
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

// What the bill was charged, when that is not what these prices add up to:
// one row under the status, the Capacity Units beside the amount.
function ChargedRow({ charged }: { charged: { cu: string; amount: string } }) {
  return (
    <div className="explain-charged">
      <span>Charged</span>
      <span className="explain-charged-value">
        <span className="charge-cu">{charged.cu}</span>
        {' · '}
        <strong>{charged.amount}</strong>
      </span>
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
  const prices = unitPrices(
    machines,
    hours,
    rate,
    total.CC,
    useAtomValue(costPrecisionAtom),
  );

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

// The runtime a bill belongs to, as label and value rows. The runtime ID is
// long: it wraps inside the card, and the full text is its tooltip.
function RuntimeFacts({ facts }: { facts: Statement['meta'] }) {
  return (
    <dl className="statement-facts">
      {facts.map(({ label, value }) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd title={value}>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

// Sticky while the card fits under the shell bar, a plain block when it does
// not: a taller card scrolls with the page, so it is never cut and never
// scrolls inside itself. Measured against the floorplan's own height.
function useStickyWhenFits() {
  // A state, not a ref object: the aside is not there on a refused link.
  const [side, setSide] = useState<HTMLElement | null>(null);
  const [fits, setFits] = useState(false);

  useLayoutEffect(() => {
    const card = side?.firstElementChild;
    const frame = side?.closest('[data-floorplan]');
    if (!side || !card || !frame) return;
    const measure = () => {
      const top = parseFloat(getComputedStyle(side).top) || 0;
      // The card keeps the same gap below as above.
      setFits(
        card.getBoundingClientRect().height <= frame.clientHeight - 2 * top,
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(card);
    observer.observe(frame);
    return () => observer.disconnect();
  }, [side]);

  return { setSide, className: fits ? ' explain-side--sticky' : '' };
}

// The answer, beside the charges: the total as the hero, what it is and how
// it adds up. Same card as the other modes' answers.
function AnswerCard({
  statement,
  canScale,
  cluster,
}: {
  statement: Statement;
  canScale: boolean;
  // The configuration that came with a bill: its pools, as a bill uses them.
  cluster: ReturnType<typeof billPools> | null;
}) {
  const view = statementView(statement, useAtomValue(costPrecisionAtom));
  const { billed, charged, heroLabel, heroCaption, amount } = view;
  const status = statementStatus(statement);
  const facts = statement.meta;
  const range = useMemo(
    () =>
      billed && cluster
        ? billRangeView(billRange(statement, cluster), statement.rate)
        : null,
    [billed, cluster, statement],
  );

  // The statement heading, runtime metadata and charge names may be private.
  // Publish only the formatted figures and period already on the answer card.
  const estimateRange = useAtomValue(costRangeViewAtom);
  const figures = billed
    ? range && !range.fixed
      ? range.figures
      : []
    : canScale
      ? estimateRange.options
      : [];
  const answer = [
    heroLabel,
    amount,
    heroCaption,
    status.text,
    ...figures
      .filter(({ key }) => key === 'min' || key === 'max')
      .map(({ label, value }) => `${label} ${value}`),
    charged && `Charged ${charged.amount} · ${charged.cu}`,
    billed && 'Your invoice remains the reference.',
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <Card className="summary explain-answer" accessibleName="Cost answer">
      <div className="summary-body">
        <section className="summary-hero" aria-label={heroLabel}>
          <HeaderKpi
            hero
            estimate={answer}
            label={heroLabel}
            value={amount}
            caption={heroCaption}
          />
        </section>
        {billed && (
          <section className="explain-status" aria-label="Status">
            <ObjectStatus state={status.state} showDefaultIcon>
              {status.text}
            </ObjectStatus>
            {charged && <ChargedRow charged={charged} />}
          </section>
        )}
        {range && <BillRange view={range} />}
        {!billed && (
          <section aria-label="Range">
            <p className="statement-note">
              {canScale
                ? 'The cluster grows and shrinks with load. The cost follows, between these two ends.'
                : 'This cluster has a fixed size. As long as it runs, the cost per hour stays the same; only the hours change the total.'}
            </p>
            <CostRange readOnly />
          </section>
        )}
        <section className="explain-block" aria-labelledby="explain-calc-title">
          <Title id="explain-calc-title" level="H2" size="H5">
            Calculation
          </Title>
          <StatementCalculation statement={statement} />
          {billed && (
            <p className="caption">
              Explained with this calculator&apos;s prices for each metered
              quantity. Your invoice remains the reference.
            </p>
          )}
          <div className="explain-help">
            <HelpLink docKey="metering">
              How Capacity Units are calculated
            </HelpLink>
          </div>
        </section>
        {facts.length > 0 && (
          <section
            className="explain-block"
            data-agent-hidden
            aria-labelledby="explain-runtime-title"
          >
            <Title id="explain-runtime-title" level="H2" size="H5">
              Runtime
            </Title>
            <RuntimeFacts facts={facts} />
          </section>
        )}
      </div>
    </Card>
  );
}

// Read-only: where the cost of one configuration, or of one bill, comes
// from. Opened through a link, for example from a billing service, so
// nothing here can be edited; the way to change an estimate is to open its
// configuration in the calculator. The template of the other modes: a
// heading, cards of detail on the left, the answer card on the right (above
// the cards on narrow screens), the cost flow and assumptions below.
export default function ExplainMode() {
  const setMode = useSetAtom(modeAtom);
  const problem = useAtomValue(linkProblemAtom);
  const details = useAtomValue(linkProblemDetailsAtom);
  const usage = useAtomValue(explainUsageAtom);
  const estimate = useAtomValue(estimateStatementAtom);
  const canScale = useAtomValue(canScaleAtom);
  const billHasConfig = useAtomValue(explainBillHasConfigAtom);
  const snapshot = useAtomValue(configSnapshotAtom);
  const cluster = useMemo(
    () => (usage && billHasConfig ? billPools(snapshot) : null),
    [usage, billHasConfig, snapshot],
  );
  const { setSide, className: sideClass } = useStickyWhenFits();
  const statement = useMemo(
    () => (usage ? usageToStatement(usage) : estimate),
    [usage, estimate],
  );
  const unitPeriod = describeBillingPeriod(
    useAtomValue(timeConsumptionState),
  ).unit;
  const precision = useAtomValue(costPrecisionAtom);
  const view = statementView(statement, precision);
  const { billed, title, subline, mismatch, lineCount, hasScaleOut } = view;
  useDocumentTitle(problem ? 'Cost Explanation' : title);

  // The cost flow of what is explained: a bill has no estimate behind it.
  const flowInput = useMemo<CostFlowInput>(
    () => ({
      groups: statement.groups,
      totalCosts: {
        CU: statement.totalCU,
        CC: statement.totalCU * statement.rate,
      },
      conversionRate: statement.rate,
      precision: statementPrecision(statement.source, precision),
    }),
    [statement, precision],
  );

  // Without a readable link there is nothing to explain; showing the
  // default cluster instead would pass for the reader's own cost.
  if (problem) {
    return (
      <FloorplanFrame>
        <DynamicPage className="explain-page" hidePinButton>
          <h1 className="visually-hidden">Cost Explanation</h1>
          <div className="statement-problem" data-agent-hidden>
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
                <span className="helper">
                  Details for whoever created the link
                </span>
                <ul className="caption">
                  {details.map((detail) => (
                    <li key={detail}>{detail}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </DynamicPage>
      </FloorplanFrame>
    );
  }

  return (
    <FloorplanFrame>
      <DynamicPage className="explain-page" hidePinButton>
        <div className="explain-layout">
          <div className="page-heading-row">
            <header
              className="page-heading"
              data-agent-hidden={billed || undefined}
            >
              <Title level="H1" size="H4">
                {title}
              </Title>
              <span className="page-heading-subline">{subline}</span>
            </header>
            <CopyLinkButton />
          </div>
          {mismatch && statement.check && (
            <ChargeMismatch check={statement.check} />
          )}
          <div className="page-grid">
            <div
              className="page-config"
              data-agent-hidden={billed || undefined}
            >
              <Section id="charges" title="Charges">
                <Headline statement={statement} />
                <Charges statement={statement} />
              </Section>
              {!billed && (
                <Section
                  id="one-more"
                  title="What One More Costs"
                  description={`Per ${unitPeriod}, at this cluster's hours and price per unit.`}
                >
                  <UnitPrices />
                </Section>
              )}
            </div>
            <aside
              ref={setSide}
              className={`page-summary explain-side${sideClass}`}
            >
              <AnswerCard
                statement={statement}
                canScale={canScale}
                cluster={cluster}
              />
            </aside>
          </div>
          <div className="page-config" data-agent-hidden={billed || undefined}>
            {/* One or two rectangles say nothing the charges above do not. */}
            {lineCount >= 3 && (
              <Section
                id="cost-flow"
                title="Cost Flow"
                description={`Each charge flows into its group, the groups into the total.${
                  hasScaleOut
                    ? ' Striped bands are nodes added at busy times.'
                    : ''
                }`}
              >
                {/* The full flow needs width for its captions; phones get the
                    compact one. */}
                <div className="statement-flow-wide">
                  <CostSankey detail="full" input={flowInput} />
                </div>
                <div className="statement-flow-narrow">
                  <CostSankey detail="compact" input={flowInput} />
                </div>
              </Section>
            )}
            {!billed && (
              <Section id="assumptions" title="Assumptions">
                <AssumptionsContent />
              </Section>
            )}
          </div>
          {!billed && <LegalDisclaimer />}
        </div>
      </DynamicPage>
    </FloorplanFrame>
  );
}

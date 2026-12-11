import { useMemo, useState } from 'react';
import {
  Button,
  DatePicker,
  Input,
  MessageStrip,
  Option,
  Select,
  StepInput,
  TextArea,
  Title,
} from '@ui5/webcomponents-react';
import Field from '../../../components/common/Field';
import { describeBillingPeriod } from '../../../utils/billingPeriod';
import { formatCU, formatNumber, formatPercent } from '../../../utils/format';
import { periodDays } from '../usageStatement';
import { EXAMPLE_GROUPS, EXAMPLES } from './examples';
import {
  billRangeOf,
  checkConfig,
  checkUsage,
  ConfigCheck,
  PayloadTexts,
  toText,
  UsageCheck,
} from './links';
import {
  CHARGE_DIFFERENCE,
  chargeCheck,
  JsonObject,
  readObject,
  scaleNodeHours,
  setCharge,
  setConversionRate,
  setPeriod,
  setRate,
} from './quickEdits';

const groupTitle = (id: string) =>
  EXAMPLE_GROUPS.find((group) => group.id === id)?.title ?? '';

function Details({ items }: { items: string[] }) {
  return (
    <ul className="examples-details">
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}

// What Explain makes of the statement, in its own words when it refuses it.
function UsageVerdict({
  check,
  hasConfig,
}: {
  check: UsageCheck | null;
  hasConfig: boolean;
}) {
  if (!check) {
    return (
      <p className="caption">
        {hasConfig
          ? 'No statement: Explain shows the configuration as an estimate.'
          : 'No statement and no configuration: Explain says the link does not say what to explain.'}
      </p>
    );
  }
  if (!check.ok) {
    return (
      <MessageStrip design="Negative" hideCloseButton>
        {check.problem === 'unsupported'
          ? 'Explain refuses this statement as made for a newer version:'
          : 'Explain refuses this statement:'}
        <Details items={check.details} />
      </MessageStrip>
    );
  }
  const { statement, totalCU } = check;
  const charge = chargeCheck(statement.chargedCU, totalCU);
  const charged =
    statement.chargedCU === undefined ? '' : formatCU(statement.chargedCU);
  const comparison = {
    matches: `matches the charged ${charged}`,
    differs: `differs from the charged ${charged}`,
    none: 'there is no charged total to compare with',
  }[charge];
  return (
    <MessageStrip
      design={charge === 'matches' ? 'Positive' : 'Information'}
      hideCloseButton
    >
      Explain reads this bill: {formatCU(totalCU)} over{' '}
      {periodDays(statement.period) * 24} hours, at a rate of{' '}
      {formatNumber(statement.rate ?? 1)}; {comparison}.
    </MessageStrip>
  );
}

// Where a bill falls against its configuration over the same period, as the
// Explain page works it out.
function rangeText(usage: UsageCheck & { ok: true }, config: ConfigCheck) {
  if (!config.ok) return null;
  const range = billRangeOf(usage.statement, config.snapshot);
  const where = {
    'at-minimum': 'at the minimum',
    below: 'below the minimum',
    above: 'above the maximum',
    within: `${formatPercent(range.fraction)} of the way from the minimum to the maximum`,
  }[range.position];
  return `Over the bill's ${range.periodHours} hours this configuration costs ${formatCU(range.minCU)} with every pool at its minimum and ${formatCU(range.maxCU)} at its maximum. The bill comes to ${formatCU(range.billedCU)}: ${where}.`;
}

// What Explain makes of the configuration, and what it would change in it.
function ConfigVerdict({
  check,
  usage,
}: {
  check: ConfigCheck | null;
  usage: UsageCheck | null;
}) {
  if (!check) {
    return <p className="caption">No configuration in the link.</p>;
  }
  if (!check.ok) {
    return (
      <MessageStrip design="Negative" hideCloseButton>
        Explain refuses this configuration:
        <Details items={check.details} />
      </MessageStrip>
    );
  }
  const unit = describeBillingPeriod(check.snapshot.hoursPerMonth).unit;
  const range = usage?.ok ? rangeText(usage, check) : null;
  return (
    <>
      <MessageStrip design="Positive" hideCloseButton>
        {range ??
          `Explain reads this estimate: ${formatCU(check.totalCU)} per ${unit}, from ${formatCU(check.range.min.CU)} to ${formatCU(check.range.max.CU)}.`}
      </MessageStrip>
      {check.adjusted.length > 0 && (
        <MessageStrip design="Critical" hideCloseButton>
          The calculator keeps values in range, so Explain uses these instead of
          what the link says:
          <Details items={check.adjusted} />
        </MessageStrip>
      )}
    </>
  );
}

interface Props {
  texts: PayloadTexts;
  onChange: (texts: PayloadTexts) => void;
  sourceId: string;
  onLoad: (id: string) => void;
}

// The payloads of the link as JSON, with quick controls for the common
// experiments and what Explain makes of them, checked as they are typed.
export default function LinkBuilder({
  texts,
  onChange,
  sourceId,
  onLoad,
}: Props) {
  const [factor, setFactor] = useState(1.1);
  const usageCheck = useMemo(() => checkUsage(texts.usage), [texts.usage]);
  const configCheck = useMemo(() => checkConfig(texts.config), [texts.config]);
  const usage = useMemo(() => readObject(texts.usage), [texts.usage]);
  const config = useMemo(() => readObject(texts.config), [texts.config]);
  const priceable = useMemo(
    () => !!usage && setCharge(usage, 'matches') !== null,
    [usage],
  );

  const writeUsage = (next: JsonObject) =>
    onChange({ ...texts, usage: toText(next) });

  const rate = usage?.rate ?? config?.conversionRate;
  const setRates = (value: string) => {
    const next = { ...texts };
    if (usage) {
      const { rate: _, ...rest } = usage;
      next.usage = toText(value === '' ? rest : setRate(usage, Number(value)));
    }
    if (config && value !== '') {
      next.config = toText(setConversionRate(config, Number(value)));
    }
    onChange(next);
  };

  const period = (usage?.period ?? {}) as { start?: unknown; end?: unknown };
  const start = typeof period.start === 'string' ? period.start : '';
  const end = typeof period.end === 'string' ? period.end : '';

  return (
    <div className="examples-builder">
      <div className="examples-controls">
        <Field label="Start From" htmlFor="examples-source" wide>
          <Select
            id="examples-source"
            value={sourceId}
            onChange={(event) =>
              onLoad(event.detail.selectedOption.value ?? '')
            }
          >
            {EXAMPLES.map(({ id, group, title }) => (
              <Option key={id} value={id}>
                {`${groupTitle(group)}: ${title}`}
              </Option>
            ))}
          </Select>
        </Field>
        <Field label="Conversion Rate" htmlFor="examples-rate">
          <Input
            id="examples-rate"
            type="Number"
            value={typeof rate === 'number' ? String(rate) : ''}
            disabled={!usage && !config}
            onChange={(event) => setRates(event.target.value)}
          />
          <span className="caption">
            EUR per CU, in the statement and the configuration. Empty: list
            price.
          </span>
        </Field>
        <Field label="Billing Period" htmlFor="examples-start">
          <span className="examples-pair">
            <DatePicker
              id="examples-start"
              accessibleName="Billing period start"
              valueFormat="yyyy-MM-dd"
              displayFormat="yyyy-MM-dd"
              value={start}
              disabled={!usage}
              onChange={(event) =>
                usage && writeUsage(setPeriod(usage, event.target.value, end))
              }
            />
            <DatePicker
              accessibleName="Billing period end"
              valueFormat="yyyy-MM-dd"
              displayFormat="yyyy-MM-dd"
              value={end}
              disabled={!usage}
              onChange={(event) =>
                usage && writeUsage(setPeriod(usage, start, event.target.value))
              }
            />
          </span>
        </Field>
        <Field label="Scale Node-Hours" htmlFor="examples-factor">
          <span className="examples-pair">
            <StepInput
              id="examples-factor"
              value={factor}
              min={0}
              step={0.1}
              valuePrecision={2}
              disabled={!usage}
              onChange={(event) => setFactor(event.target.value)}
            />
            <Button
              disabled={!usage}
              onClick={() => usage && writeUsage(scaleNodeHours(usage, factor))}
            >
              Scale
            </Button>
          </span>
          <span className="caption">
            Every pool's node-hours times this factor.
          </span>
        </Field>
        <Field label="Charged Total">
          <span className="examples-pair">
            <Button
              disabled={!priceable}
              onClick={() =>
                usage && writeUsage(setCharge(usage, 'matches') ?? usage)
              }
            >
              Matches
            </Button>
            <Button
              disabled={!priceable}
              onClick={() =>
                usage && writeUsage(setCharge(usage, 'differs') ?? usage)
              }
            >
              {`Differs by +${formatNumber(CHARGE_DIFFERENCE * 100)} %`}
            </Button>
            <Button
              disabled={!usage || usage.chargedCU === undefined}
              onClick={() => usage && writeUsage(setCharge(usage, 'none')!)}
            >
              None
            </Button>
          </span>
          <span className="caption">
            Set from the calculator's sum of the statement.
          </span>
        </Field>
      </div>

      <div className="examples-editors">
        <div className="examples-editor">
          <Title level="H4" size="H5" id="examples-usage-title">
            Usage Statement
          </Title>
          <TextArea
            className="examples-json"
            rows={18}
            value={texts.usage}
            placeholder="Empty: the link carries no statement"
            accessibleNameRef="examples-usage-title"
            onInput={(event) =>
              onChange({ ...texts, usage: event.target.value })
            }
          />
          <UsageVerdict check={usageCheck} hasConfig={!!configCheck} />
        </div>
        <div className="examples-editor">
          <Title level="H4" size="H5" id="examples-config-title">
            Configuration
          </Title>
          <TextArea
            className="examples-json"
            rows={18}
            value={texts.config}
            placeholder="Empty: the link carries no configuration"
            accessibleNameRef="examples-config-title"
            onInput={(event) =>
              onChange({ ...texts, config: event.target.value })
            }
          />
          <ConfigVerdict check={configCheck} usage={usageCheck} />
        </div>
      </div>
    </div>
  );
}

import { ComponentType } from 'react';
import { useAtom } from 'jotai';
import {
  ResponsivePopover,
  SegmentedButton,
  SegmentedButtonItem,
} from '@ui5/webcomponents-react';
import config from '../../config.json';
import { timeConsumptionState } from '../../state/additionalConfig/timeConsumptionState';
import { applyConversionRateState } from '../../state/additionalConfig/applyConversionRateState';
import {
  CONVERSION_RATE_HINT,
  HOURS_HINT,
  HOUR_PRESETS,
  presetHours,
} from '../../state/additionalConfig/billingText';
import { billingOpenerId } from '../anchors';
import { BillingSetting, billingEditorState } from '../../state/uiState';
import './BillingSettingEditor.css';
import Field from '../common/Field';
import NumberInput from '../common/NumberInput';

const { TimeConsumption, ConversionRate, CurrencyCode } = config;

function HoursField() {
  const [hours, setHours] = useAtom(timeConsumptionState);
  return (
    <Field label="Running hours" htmlFor="hours-input" hint={HOURS_HINT}>
      <SegmentedButton
        className="hours-presets"
        accessibleName="Running time presets"
        onSelectionChange={(event) => {
          const selected = presetHours(
            event.detail.selectedItems[0]?.dataset.hours,
          );
          if (selected) setHours(selected);
        }}
      >
        {HOUR_PRESETS.map(({ label, hours: presetValue }) => (
          <SegmentedButtonItem
            key={label}
            data-hours={presetValue}
            selected={hours === presetValue}
          >
            {label}
            <span className="hours-preset-detail"> · {presetValue} h</span>
          </SegmentedButtonItem>
        ))}
      </SegmentedButton>
      <NumberInput
        id="hours-input"
        value={hours}
        setValue={setHours}
        min={TimeConsumption.Min}
        max={TimeConsumption.Max}
        step={TimeConsumption.Step}
        unit="h"
      />
    </Field>
  );
}

function ConversionRateField() {
  const [rate, setRate] = useAtom(applyConversionRateState);
  return (
    <Field
      label="Conversion rate"
      htmlFor="conversion-rate-input"
      hint={CONVERSION_RATE_HINT}
    >
      <NumberInput
        id="conversion-rate-input"
        value={rate}
        setValue={setRate}
        min={ConversionRate.Min}
        max={ConversionRate.Max}
        step={ConversionRate.Step}
        decimals={2}
        unit={`${CurrencyCode} per CU`}
      />
    </Field>
  );
}

const editors: Record<
  BillingSetting,
  { title: string; field: ComponentType; input: string }
> = {
  hours: { title: 'Running hours', field: HoursField, input: 'hours-input' },
  rate: {
    title: 'Conversion rate',
    field: ConversionRateField,
    input: 'conversion-rate-input',
  },
};

// Edits a billing assumption in place, next to whatever opened it.
export default function BillingSettingEditor() {
  const [editor, setEditor] = useAtom(billingEditorState);
  const {
    title,
    field: EditorField,
    input,
  } = editors[editor?.setting ?? 'hours'];

  return (
    <ResponsivePopover
      opener={editor && billingOpenerId(editor.setting, editor.source)}
      open={editor !== null}
      headerText={title}
      initialFocus={input}
      placement="Bottom"
      className="billing-setting-editor"
      onClose={() => setEditor(null)}
    >
      <div className="billing-setting-editor-content">
        {editor && <EditorField />}
      </div>
    </ResponsivePopover>
  );
}

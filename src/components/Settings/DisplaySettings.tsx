import { useAtom, useAtomValue } from 'jotai';
import { Label } from '@ui5/webcomponents-react/Label';
import {
  costPrecisionAtom,
  precisionSavedAtom,
} from '../../state/displaySettings';
import RadioChoice from '../../ui/fields/RadioChoice';
import { COST_PRECISIONS, formatCurrency } from '../../utils/format';

// This example shows a different result for each rounding increment.
const EXAMPLE = 1232.78;

export default function DisplaySettings() {
  const [precision, setPrecision] = useAtom(costPrecisionAtom);
  const saved = useAtomValue(precisionSavedAtom);

  return (
    <>
      <div className="settings-line">
        <Label>Estimate Precision</Label>
        <span className="caption">Example</span>
      </div>
      <RadioChoice
        className="precision-options"
        accessibleName="Estimate precision"
        value={precision}
        onChange={setPrecision}
        options={COST_PRECISIONS.map((value) => {
          const label =
            value === 'full'
              ? 'Full precision'
              : `Nearest ${formatCurrency(Number(value), value)}`;
          return {
            value,
            label,
            content: (
              <span className="settings-line">
                <span>{label}</span>{' '}
                <span className="precision-example">
                  {formatCurrency(EXAMPLE, value)}
                </span>
              </span>
            ),
          };
        })}
      />
      <span className="helper">
        Totals use the original amounts, so rounded items may not add up
        exactly. Bills and exports keep their precision.
      </span>
      <span className="caption" role="status">
        {saved
          ? 'This browser remembers your choice. Shared links use the reader’s settings.'
          : 'Browser storage is unavailable. This preference lasts until you reload.'}
      </span>
    </>
  );
}

import { useAtomValue } from 'jotai';
import { Label } from '@ui5/webcomponents-react/Label';
import { billingPeriodAtom } from '../../state/additionalConfig/billingPeriodState';
import { calculationViewAtom } from '../../state/breakdown/calculationView';
import Button from '../../ui/actions/Button';
import { useOpenSettings } from './SettingsDialog';

function EditPricing() {
  const openSettings = useOpenSettings();
  return (
    <Button
      compact
      className="edit-pricing"
      design="Transparent"
      icon="edit"
      accessibleName="Edit Pricing"
      accessibilityAttributes={{ hasPopup: 'dialog' }}
      onClick={() => openSettings('pricing')}
    />
  );
}

export default function PricingAssumptions({
  readOnly = false,
}: {
  readOnly?: boolean;
}) {
  const { hoursLabel, rateLabel } = useAtomValue(calculationViewAtom);
  const { unit } = useAtomValue(billingPeriodAtom);

  return (
    <div className="header-kpi-caption-line">
      <Label wrappingType="Normal">
        {unit === hoursLabel ? rateLabel : `${hoursLabel} · ${rateLabel}`}
      </Label>
      {!readOnly && <EditPricing />}
    </div>
  );
}

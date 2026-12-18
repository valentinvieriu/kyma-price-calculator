import Link from '../../ui/actions/Link';
import Disclosure from '../common/Disclosure';
import HelpLink from '../common/HelpLink';
import CalculationRows from './CalculationRows';

export default function CalculationPanel({
  onShowAssumptions,
}: {
  onShowAssumptions?: () => void;
}) {
  return (
    <Disclosure title="How This Is Calculated" headerLevel="H3">
      <CalculationRows />
      <div className="kpc-inline summary-help">
        <HelpLink docKey="metering">SAP Metering Guide</HelpLink>
        {onShowAssumptions && (
          <Link onClick={onShowAssumptions}>Assumptions and Notes</Link>
        )}
      </div>
    </Disclosure>
  );
}

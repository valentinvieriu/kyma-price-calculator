import { useAtomValue } from 'jotai';
import { Title } from '@ui5/webcomponents-react';
import Link from '../../ui/actions/Link';
import HowCalculated from '../common/HowCalculated';
import HelpLink from '../common/HelpLink';
import { costLineCountAtom } from '../../state/breakdown/costLines';
import CalculationRows from './CalculationRows';
import CostSankey from './CostSankey';
import CopyCuButton from './CopyCuButton';

export const CALCULATION_LABEL = 'How This Is Calculated';

// One answer to "how was this calculated": the equation, then the cost flow
// from each charge to the total once there is more than one charge.
export default function CalculationPanel({
  cu,
  onShowAssumptions,
}: {
  // The total to copy for the SAP Discovery Center estimator, which sits with
  // the figures it is derived from rather than in the card's header.
  cu?: number;
  onShowAssumptions?: () => void;
}) {
  const flow = useAtomValue(costLineCountAtom) >= 2;
  return (
    <HowCalculated label={CALCULATION_LABEL} wide={flow}>
      {(close) => (
        <>
          <CalculationRows />
          {flow && (
            <section aria-labelledby="calculation-flow-title">
              <Title id="calculation-flow-title" level="H3" size="H6">
                Cost Flow
              </Title>
              <CostSankey detail="full" dense />
            </section>
          )}
          {/* Copying, outside help and leaving for Assumptions stay manual. */}
          <div className="kpc-inline summary-help" data-agent-hidden>
            {cu !== undefined && <CopyCuButton cu={cu} labelled />}
            <HelpLink docKey="metering">SAP Metering Guide</HelpLink>
            {onShowAssumptions && (
              <Link
                onClick={() => {
                  close();
                  onShowAssumptions();
                }}
              >
                Assumptions and Notes
              </Link>
            )}
          </div>
        </>
      )}
    </HowCalculated>
  );
}

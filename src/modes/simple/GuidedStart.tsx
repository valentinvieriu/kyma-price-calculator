import { useAtomValue, useSetAtom } from 'jotai';
import { MessageStrip } from '@ui5/webcomponents-react/MessageStrip';
import { Title } from '@ui5/webcomponents-react/Title';
import Button from '../../ui/actions/Button';
import {
  configSnapshotAtom,
  DEFAULT_SNAPSHOT,
} from '../../state/configSnapshot';
import { totalCostsAtom } from '../../state/costState';
import { costPrecisionAtom } from '../../state/displaySettings';
import { billingPeriodAtom } from '../../state/additionalConfig/billingPeriodState';
import { formatCurrency } from '../../utils/format';
import { startApplicationsAtom } from './guidedActions';
import { sameCluster } from './guidedState';

// A shared configuration without usable answers stays intact until requested.
export default function GuidedStart() {
  const startApplications = useSetAtom(startApplicationsAtom);
  const snapshot = useAtomValue(configSnapshotAtom);
  const total = useAtomValue(totalCostsAtom);
  const precision = useAtomValue(costPrecisionAtom);
  const period = useAtomValue(billingPeriodAtom);

  return (
    <div className="guided-fields">
      <Title level="H2" size="H4" wrappingType="Normal">
        Applications
      </Title>
      <p className="guided-help">
        This link has no application list. Start with two examples and edit them
        to match what you run.
      </p>
      {!sameCluster(snapshot, DEFAULT_SNAPSHOT) && (
        <MessageStrip design="Information" hideCloseButton>
          Starting here replaces your estimate of{' '}
          {formatCurrency(total.CC, precision)} per {period.unit}. You can
          restore it with your browser’s Back button.
        </MessageStrip>
      )}
      <Button
        design="Emphasized"
        endIcon="arrow-right"
        onClick={startApplications}
      >
        Open Guided
      </Button>
    </div>
  );
}

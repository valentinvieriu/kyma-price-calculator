import { useEffect, useRef } from 'react';
import { useAtomValue } from 'jotai';
import announce from '@ui5/webcomponents-base/dist/util/InvisibleMessage.js';
import InvisibleMessageMode from '@ui5/webcomponents-base/dist/types/InvisibleMessageMode.js';
import { HERO_LABELS } from '../Summary/heroLabels';
import { billingPeriodAtom } from '../../state/additionalConfig/billingPeriodState';
import { effectiveScenarioAtom } from '../../state/scenarioState';
import { costPrecisionAtom } from '../../state/displaySettings';
import {
  scenarioCategoriesAtom,
  type CostScenario,
} from '../../state/costState';
import { createAnnouncer } from '../../utils/announcer';
import { formatCU, formatCurrency } from '../../utils/format';

// The total changes far from the control that changed it, so a screen reader
// would never hear it (WCAG 4.1.3). Once the inputs have been quiet for a
// second, the new total is announced politely. Used once per page: the
// breakdown card also renders in a dialog.
export default function useAnnounceTotal(fixedScenario?: CostScenario) {
  const active = useAtomValue(effectiveScenarioAtom);
  const scenario = fixedScenario ?? active;
  const { totalCosts } = useAtomValue(scenarioCategoriesAtom)[scenario];
  const period = useAtomValue(billingPeriodAtom);
  const precision = useAtomValue(costPrecisionAtom);
  const announcer = useRef(
    createAnnouncer((message) =>
      announce(message, InvisibleMessageMode.Polite),
    ),
  );

  const message = `${HERO_LABELS[scenario]} ${formatCurrency(totalCosts.CC, precision)} per ${period.unit}, ${formatCU(totalCosts.CU, precision)}`;

  useEffect(() => {
    announcer.current.set(message);
  }, [message]);

  useEffect(() => {
    const current = announcer.current;
    return () => current.cancel();
  }, []);
}

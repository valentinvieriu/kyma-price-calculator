import { atom } from 'jotai';
import {
  BillingPeriod,
  describeBillingPeriod,
} from '../../utils/billingPeriod';
import { timeConsumptionState } from './timeConsumptionState';

// How the billing duration is worded in titles, totals and subtotals: "month"
// at the default 720 hours, "week", "day", or "500 h" for anything else.
export const billingPeriodAtom = atom<BillingPeriod>((get) =>
  describeBillingPeriod(get(timeConsumptionState)),
);
billingPeriodAtom.debugLabel = 'billingPeriodAtom';

import { useState } from 'react';
import { useAtomValue } from 'jotai';
import { copyText } from '../../utils/clipboard';
import { Bar } from '@ui5/webcomponents-react';
import { EstimateOutput } from '../../ui/EstimateOutput';
import Button from '../../ui/actions/Button';
import Link from '../../ui/actions/Link';
import Menu from '../../ui/overlays/Menu';
import Toast from '../../ui/overlays/Toast';
import { GuidedAnswers, guidedInSyncAtom, guidedPlanAtom } from './guidedState';
import { provisionParameters, provisionText } from './provision';

interface Props {
  view: 'form' | 'result';
  // None before a starting point is chosen.
  answers: GuidedAnswers | null;
  // Narrow screens: the estimate is not beside the questions, so the price
  // opens it, and the steps are walked one at a time.
  compact: boolean;
  // Phones: the row is tighter, so labels are shorter and Start Over moves.
  phone: boolean;
  // The price and its period, shown where the estimate card is out of sight.
  price: { price: string; per: string; estimate: string };
  step: number;
  lastStep: number;
  onStep: (step: number) => void;
  onShowEstimate: () => void;
  onReview: () => void;
  onEdit: () => void;
  onStartOver: () => void;
}

// The finishing actions of Guided, in a footer toolbar that stays in view:
// the form walks the steps with "Next Step" and ends in "Review", the result in
// "Copy Parameters". On narrow screens the price is on the left, as a link that
// opens the estimate. Start Over, the way back to nothing, is always last; on
// a phone it hides behind an overflow button for room.
//
// `DynamicPage` puts its footer in a slot, so this returns the bar and the
// toast as parts instead of rendering them itself.
export default function useGuidedFooter({
  view,
  answers,
  compact,
  phone,
  price,
  step,
  lastStep,
  onStep,
  onShowEstimate,
  onReview,
  onEdit,
  onStartOver,
}: Props) {
  const plan = useAtomValue(guidedPlanAtom);
  const inSync = useAtomValue(guidedInSyncAtom);
  const [toast, setToast] = useState<string | null>(null);

  const provision =
    answers && plan && inSync ? provisionParameters(answers, plan) : null;
  const copyParameters = async () => {
    if (!provision || !answers) return;
    setToast(
      (await copyText(provisionText(answers, provision)))
        ? 'Parameters copied'
        : 'Select the parameters on the page to copy them',
    );
  };

  const footer = answers ? (
    <Bar
      design="FloatingFooter"
      startContent={
        compact && view === 'form' ? (
          <EstimateOutput aria-label="Current estimate" value={price.estimate}>
            <span className="visually-hidden">{price.estimate}</span>
            <Link
              className="guided-footer-price"
              accessibleName="Your Estimate"
              onClick={onShowEstimate}
            >
              <strong>{price.price}</strong>
              {price.per}
            </Link>
          </EstimateOutput>
        ) : undefined
      }
      endContent={
        <div className="kpc-inline guided-footer-actions">
          {view === 'form' ? (
            <>
              {step >= 1 && (
                <Button
                  design="Transparent"
                  icon={phone ? 'nav-back' : undefined}
                  accessibleName={phone ? 'Previous' : 'Previous Step'}
                  onClick={() => onStep(step - 1)}
                >
                  {!phone && 'Previous Step'}
                </Button>
              )}
              {step < lastStep ? (
                <Button design="Emphasized" onClick={() => onStep(step + 1)}>
                  Next Step
                </Button>
              ) : (
                <Button design="Emphasized" onClick={onReview}>
                  Review
                </Button>
              )}
            </>
          ) : (
            <>
              <Button design="Transparent" onClick={onEdit}>
                Edit
              </Button>
              <Button
                design="Emphasized"
                icon={phone ? undefined : 'copy'}
                disabled={!provision}
                onClick={copyParameters}
                data-agent-hidden
              >
                Copy Parameters
              </Button>
            </>
          )}
          {phone ? (
            <Menu
              manual
              icon="overflow"
              iconOnly
              id="guided-footer-more"
              label="More"
              items={[{ label: 'Start Over', onSelect: onStartOver }]}
            />
          ) : (
            <Button
              design="Transparent"
              onClick={onStartOver}
              data-agent-hidden
            >
              Start Over
            </Button>
          )}
        </div>
      }
    />
  ) : undefined;

  return {
    footer,
    toast: <Toast message={toast} onClose={() => setToast(null)} />,
  };
}

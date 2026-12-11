import { useState } from 'react';
import { useAtomValue } from 'jotai';
import { copyText } from '../../utils/clipboard';
import {
  Bar,
  Button,
  Link,
  Menu,
  MenuItem,
  Toast,
} from '@ui5/webcomponents-react';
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
  price: { price: string; per: string };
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
// a phone's form it hides behind an overflow button for room.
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
  const [moreOpen, setMoreOpen] = useState(false);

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

  const footer = (
    <Bar
      design="FloatingFooter"
      startContent={
        // The result view opens on the estimate.
        compact && view === 'form' ? (
          <Link
            className="guided-footer-price"
            accessibleName={`Your estimate: ${price.price}${price.per}`}
            onClick={onShowEstimate}
          >
            <strong>{price.price}</strong>
            {price.per}
          </Link>
        ) : undefined
      }
      endContent={
        view === 'form' ? (
          <>
            {step >= 1 && (
              <Button design="Transparent" onClick={() => onStep(step - 1)}>
                {phone ? 'Previous' : 'Previous Step'}
              </Button>
            )}
            {step < lastStep ? (
              <Button
                design="Emphasized"
                disabled={!answers}
                onClick={() => onStep(step + 1)}
              >
                Next Step
              </Button>
            ) : (
              <Button
                design="Emphasized"
                disabled={!answers}
                onClick={onReview}
              >
                Review
              </Button>
            )}
            {phone ? (
              <>
                <Button
                  id="guided-footer-more"
                  design="Transparent"
                  icon="overflow"
                  tooltip="More"
                  accessibleName="More"
                  onClick={() => setMoreOpen(true)}
                />
                <Menu
                  open={moreOpen}
                  opener="guided-footer-more"
                  onClose={() => setMoreOpen(false)}
                  onItemClick={() => {
                    setMoreOpen(false);
                    onStartOver();
                  }}
                >
                  <MenuItem text="Start Over" />
                </Menu>
              </>
            ) : (
              <Button design="Transparent" onClick={onStartOver}>
                Start Over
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
            >
              Copy Parameters
            </Button>
            <Button design="Transparent" onClick={onStartOver}>
              Start Over
            </Button>
          </>
        )
      }
    />
  );
  const toastElement = (
    <Toast open={toast !== null} onClose={() => setToast(null)}>
      {toast}
    </Toast>
  );
  return { footer, toast: toastElement };
}

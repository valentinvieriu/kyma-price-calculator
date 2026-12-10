import { useEffect, useState } from 'react';
import { useAtomValue, useSetAtom } from 'jotai';
import { Button, Link, Text, Title, Toast } from '@ui5/webcomponents-react';
import {
  canUndoResetAtom,
  dismissResetUndoAtom,
  resetEstimateAtom,
  undoResetEstimateAtom,
} from '../../state/resetEstimateState';
import { copyLink } from '../../utils/copyLink';
import HelpLink from '../common/HelpLink';
import './PageHeader.css';

// How long the undo offer stays before the reset becomes final.
const UNDO_TIMEOUT_MS = 6000;

interface Props {
  onShowAssumptions: () => void;
}

// Offers to bring back what Reset just discarded, then lets the reset stand.
function UndoBar() {
  const undo = useSetAtom(undoResetEstimateAtom);
  const dismiss = useSetAtom(dismissResetUndoAtom);
  // The offer stays open while the user hovers over or focuses it.
  const [held, setHeld] = useState(false);

  useEffect(() => {
    if (held) return;
    const timer = setTimeout(dismiss, UNDO_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [held, dismiss]);

  return (
    <div
      className="page-header-undo-bar"
      onMouseEnter={() => setHeld(true)}
      onMouseLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
    >
      <Text>Estimate reset to defaults.</Text>
      <Button design="Transparent" onClick={() => undo()}>
        Undo
      </Button>
    </div>
  );
}

export default function PageHeader({ onShowAssumptions }: Props) {
  const reset = useSetAtom(resetEstimateAtom);
  const canUndo = useAtomValue(canUndoResetAtom);
  const [toast, setToast] = useState<string | null>(null);

  const share = async () =>
    setToast(await copyLink(navigator.clipboard, window.location.href));

  return (
    <header className="page-header">
      <div className="page-header-content">
        <div className="page-header-top">
          <div className="page-header-text">
            <Title
              level="H1"
              size="H3"
              wrappingType="Normal"
              className="page-header-title"
            >
              Estimate the costs for your Kyma runtime
            </Title>
            <div className="page-header-subline">
              <Text className="page-header-subtitle">
                Configure your cluster on SAP Business AI Platform and see how
                each choice affects the price.
              </Text>
              <div className="page-header-links">
                <HelpLink docKey="metering" subtle>
                  How Capacity Units are calculated
                </HelpLink>
                <Link design="Subtle" onClick={onShowAssumptions}>
                  Assumptions and notes
                </Link>
              </div>
            </div>
          </div>
          <div className="page-header-actions">
            <Button icon="chain-link" design="Transparent" onClick={share}>
              Copy link
            </Button>
            <Button icon="reset" design="Transparent" onClick={reset}>
              Reset
            </Button>
          </div>
        </div>
        <div className="page-header-undo" role="status">
          {canUndo && <UndoBar />}
        </div>
      </div>
      <Toast open={toast !== null} onClose={() => setToast(null)}>
        {toast}
      </Toast>
    </header>
  );
}

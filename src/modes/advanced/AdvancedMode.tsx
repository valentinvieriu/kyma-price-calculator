import { useEffect, useState } from 'react';
import { useAtom, useAtomValue, useSetAtom } from 'jotai';
import { Bar, DynamicPage } from '@ui5/webcomponents-react';
import Configurator from '../../components/Configurator/Configurator';
import ExportButtons from '../../components/Summary/ExportButtons';
import Summary from '../../components/Summary/Summary';
import { HERO_LABELS } from '../../components/Summary/heroLabels';
import LegalDisclaimer from '../../components/PageLayout/LegalDisclaimer';
import AssumptionsPanel from '../../components/PageLayout/AssumptionsPanel';
import FloorplanFrame from '../../components/PageLayout/FloorplanFrame';
import { LinkProblemStrip } from '../../components/PageLayout/PageTitle';
import Snackbar from '../../components/common/Snackbar';
import Button from '../../ui/actions/Button';
import Dialog from '../../ui/overlays/Dialog';
import { EstimateOutput } from '../../ui/EstimateOutput';
import {
  configSnapshotAtom,
  isDefaultSnapshot,
} from '../../state/configSnapshot';
import {
  canUndoResetAtom,
  dismissResetUndoAtom,
} from '../../state/resetEstimateState';
import {
  activeScenarioCategoriesAtom,
  effectiveScenarioAtom,
  selectedScenarioAtom,
} from '../../state/scenarioState';
import { billingPeriodAtom } from '../../state/additionalConfig/billingPeriodState';
import scrollToElement from '../../utils/scrollTo';
import { formatCU, formatCurrency, formatEstimate } from '../../utils/format';
import useMediaQuery from '../../components/common/useMediaQuery';
import { useDocumentTitle } from '../../utils/documentTitle';
import { TABS } from './activeSection';
import { resetWithHistoryAtom } from './advancedActions';
import useActiveSection from './useActiveSection';
import useAnnounceTotal from '../../components/common/useAnnounceTotal';
import './AdvancedMode.css';

function FooterTotal({ slot }: { slot?: string }) {
  const { totalCosts } = useAtomValue(activeScenarioCategoriesAtom);
  const scenario = useAtomValue(effectiveScenarioAtom);
  const period = useAtomValue(billingPeriodAtom);
  return (
    <EstimateOutput
      slot={slot}
      className="advanced-footer-price"
      aria-label="Current estimate"
      value={formatEstimate(HERO_LABELS[scenario], totalCosts, period.unit)}
    >
      {scenario === 'max' && 'Maximum: '}
      {scenario === 'min' && 'Minimum: '}
      <span id="total-in-currency">{formatCurrency(totalCosts.CC)}</span>
      {' per '}
      {period.unit}
      <span className="visually-hidden"> · {formatCU(totalCosts.CU)}</span>
    </EstimateOutput>
  );
}

// These jumps share one continuous document. Scrolling updates the current
// location without moving focus or unmounting any form controls.
function SectionNavigation({ phone }: { phone: boolean }) {
  const [activeSection, setActiveSection] = useActiveSection();
  const goToSection = (id: string) => {
    setActiveSection(id);
    scrollToElement(id, { block: 'start', focus: true });
  };

  return (
    <nav className="advanced-tabs" aria-label="Configuration sections">
      {TABS.map(({ id, text, phoneText }) => (
        <Button
          key={id}
          design="Transparent"
          aria-controls={id}
          aria-current={activeSection === id ? 'location' : undefined}
          accessibleName={`Go to ${text}`}
          onClick={() => goToSection(id)}
        >
          {phone ? phoneText : text}
        </Button>
      ))}
    </nav>
  );
}

export default function AdvancedMode() {
  const snapshot = useAtomValue(configSnapshotAtom);
  const [scenario, setScenario] = useAtom(selectedScenarioAtom);
  const reset = useSetAtom(resetWithHistoryAtom);
  const dismissUndo = useSetAtom(dismissResetUndoAtom);
  const canUndo = useAtomValue(canUndoResetAtom);
  // Scenario inspection belongs to Advanced only.
  useEffect(() => () => setScenario('estimated'), [setScenario]);
  const [assumptionsOpen, setAssumptionsOpen] = useState(false);
  const compact = useMediaQuery('(max-width: 960px)');
  const phone = useMediaQuery('(max-width: 600px)');
  const [breakdownOpen, setBreakdownOpen] = useState(false);
  if (!compact && breakdownOpen) setBreakdownOpen(false);

  const showAssumptions = () => {
    setBreakdownOpen(false);
    setAssumptionsOpen(true);
    // Let the dialog restore focus and the expanded content take up space
    // before focusing the destination.
    requestAnimationFrame(() =>
      requestAnimationFrame(() =>
        scrollToElement('assumptions', { block: 'start', focus: true }),
      ),
    );
  };

  useDocumentTitle('Cluster Configuration');
  useAnnounceTotal();

  return (
    <FloorplanFrame>
      <DynamicPage
        className="advanced-page"
        hidePinButton
        showFooter={compact}
        footerArea={
          compact ? (
            <Bar
              design="FloatingFooter"
              startContent={<FooterTotal />}
              endContent={
                <Button
                  className="advanced-breakdown-button"
                  design="Emphasized"
                  onClick={() => setBreakdownOpen(true)}
                >
                  Cost Breakdown
                </Button>
              }
            />
          ) : undefined
        }
      >
        <h1 className="visually-hidden">Cluster Configuration</h1>
        <div className="advanced-strip">
          <SectionNavigation phone={phone} />
          <ExportButtons
            compact={phone}
            resetDisabled={
              isDefaultSnapshot(snapshot) && scenario === 'estimated'
            }
            onReset={() => reset('reset')}
          />
        </div>
        <div className="advanced-content">
          <LinkProblemStrip />
          <div className="page-grid">
            <div className="page-config">
              <Configurator />
              <AssumptionsPanel
                open={assumptionsOpen}
                onOpenChange={setAssumptionsOpen}
              />
            </div>
            {!compact && (
              <aside className="page-summary advanced-side">
                <Summary onShowAssumptions={showAssumptions} />
              </aside>
            )}
          </div>
          <LegalDisclaimer />
        </div>
      </DynamicPage>
      {compact && (
        <Dialog
          open={breakdownOpen}
          initialFocus="advanced-breakdown-close"
          headerText="Cost Breakdown"
          onClose={() => setBreakdownOpen(false)}
        >
          <Summary embedded onShowAssumptions={showAssumptions} />
        </Dialog>
      )}
      {canUndo && (
        <Snackbar
          message="Configuration reset"
          actionText="Undo"
          onAction={() => reset('undo')}
          onClose={dismissUndo}
        />
      )}
    </FloorplanFrame>
  );
}

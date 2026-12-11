import { useEffect, useState } from 'react';
import { useAtom, useAtomValue, useSetAtom } from 'jotai';
import {
  Bar,
  Button,
  Dialog,
  DynamicPage,
  Tab,
  TabContainer,
  Toolbar,
  ToolbarButton,
} from '@ui5/webcomponents-react';
import Configurator from '../../components/Configurator/Configurator';
import ExportButtons from '../../components/Summary/ExportButtons';
import Summary from '../../components/Summary/Summary';
import LegalDisclaimer from '../../components/PageLayout/LegalDisclaimer';
import AssumptionsPanel from '../../components/PageLayout/AssumptionsPanel';
import FloorplanFrame from '../../components/PageLayout/FloorplanFrame';
import { LinkProblemStrip } from '../../components/PageLayout/PageTitle';
import Snackbar from '../../components/common/Snackbar';
import {
  configSnapshotAtom,
  isDefaultSnapshot,
} from '../../state/configSnapshot';
import {
  canUndoResetAtom,
  dismissResetUndoAtom,
  resetEstimateAtom,
  undoResetEstimateAtom,
} from '../../state/resetEstimateState';
import {
  activeScenarioCategoriesAtom,
  effectiveScenarioAtom,
  selectedScenarioAtom,
} from '../../state/scenarioState';
import { billingPeriodAtom } from '../../state/additionalConfig/billingPeriodState';
import { historyPushAtom } from '../../state/modeState';
import scrollToElement from '../../utils/scrollTo';
import { formatCurrency } from '../../utils/format';
import useMediaQuery from '../../components/common/useMediaQuery';
import { useDocumentTitle } from '../../utils/documentTitle';
import { TABS } from './activeSection';
import useActiveSection from './useActiveSection';
import useAnnounceTotal from './useAnnounceTotal';
import './AdvancedMode.css';

// The total of the inspected autoscaling scenario with its billing period,
// named when it is not the estimate: "Maximum: 5.184,00 EUR per month".
function useTotalFigure() {
  const { totalCosts } = useAtomValue(activeScenarioCategoriesAtom);
  const scenario = useAtomValue(effectiveScenarioAtom);
  const period = useAtomValue(billingPeriodAtom);
  return {
    prefix: scenario === 'estimated' ? '' : `${SCENARIO_LABELS[scenario]}: `,
    total: formatCurrency(totalCosts.CC),
    per: ` per ${period.unit}`,
  };
}

const SCENARIO_LABELS = {
  min: 'Minimum',
  estimated: 'Estimated',
  max: 'Maximum',
};

// The footer's total on narrow screens, where the breakdown card is not beside
// the inputs. Wide screens show it in the card, which carries the id instead.
function FooterTotal() {
  const { prefix, total, per } = useTotalFigure();
  return (
    <span className="advanced-footer-price">
      {prefix}
      <span id="total-in-currency">{total}</span>
      {per}
    </span>
  );
}

// Every option of the cluster next to a live estimate, for experimenting.
// A dynamic page without a title or header band: a strip of section tabs and
// actions sticks right under the shell bar, the inputs scroll below, and the
// breakdown stays beside them (a footer total and a dialog on narrow screens).
export default function AdvancedMode() {
  const snapshot = useAtomValue(configSnapshotAtom);
  const [scenario, setScenario] = useAtom(selectedScenarioAtom);
  const pushHistory = useSetAtom(historyPushAtom);
  // Reset and its undo live in state: while a reset can be undone, "Undo" is
  // on offer.
  const resetEstimate = useSetAtom(resetEstimateAtom);
  const undoReset = useSetAtom(undoResetEstimateAtom);
  const dismissUndo = useSetAtom(dismissResetUndoAtom);
  const canUndo = useAtomValue(canUndoResetAtom);
  // The other modes show the estimate, so the inspected scenario is this
  // page's alone.
  useEffect(() => () => setScenario('estimated'), [setScenario]);
  const [assumptionsOpen, setAssumptionsOpen] = useState(false);
  // On a phone the breakdown card would be the last thing on the page, so a
  // footer carries the total and opens the card in a dialog instead.
  const compact = useMediaQuery('(max-width: 960px)');
  const phone = useMediaQuery('(max-width: 600px)');
  const [breakdownOpen, setBreakdownOpen] = useState(false);

  const reset = () => {
    // A step of its own in the browser history, so Back also undoes it.
    pushHistory();
    resetEstimate();
  };

  const showAssumptions = () => {
    setAssumptionsOpen(true);
    // Wait for React and then the panel itself to render the expanded content,
    // otherwise the page is not yet tall enough to scroll the panel to the top.
    requestAnimationFrame(() =>
      requestAnimationFrame(() =>
        scrollToElement('assumptions', { block: 'start' }),
      ),
    );
  };

  const [activeSection, setActiveSection] = useActiveSection();
  const goToSection = (id: string) => {
    setActiveSection(id);
    // The "More" menu's popover cancels a smooth scroll when it closes, so
    // narrow screens jump instead.
    scrollToElement(id, {
      block: 'start',
      behavior: compact ? 'auto' : 'smooth',
    });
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
          <TabContainer
            className="advanced-tabs"
            collapsed
            onTabSelect={(event) => {
              const id = event.detail.tab.dataset.target;
              if (id) goToSection(id);
            }}
          >
            {TABS.map(({ id, text, phoneText }) => (
              <Tab
                key={id}
                data-target={id}
                text={phone ? phoneText : text}
                selected={activeSection === id}
              />
            ))}
          </TabContainer>
          {/* On a phone the tabs keep the room: Share and Reset move into
              the toolbar's overflow menu. */}
          <Toolbar
            className="advanced-actions"
            accessibleName="Page actions"
            design="Transparent"
          >
            <ExportButtons
              overflowPriority={phone ? 'AlwaysOverflow' : undefined}
            />
            <ToolbarButton
              icon="reset"
              design="Transparent"
              text="Reset"
              overflowPriority={phone ? 'AlwaysOverflow' : undefined}
              disabled={isDefaultSnapshot(snapshot) && scenario === 'estimated'}
              onClick={reset}
            />
          </Toolbar>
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
          stretch={phone}
          initialFocus="advanced-breakdown-close"
          headerText="Cost Breakdown"
          onClose={() => setBreakdownOpen(false)}
          footer={
            <Bar
              design="Footer"
              endContent={
                <Button
                  id="advanced-breakdown-close"
                  design="Emphasized"
                  onClick={() => setBreakdownOpen(false)}
                >
                  Close
                </Button>
              }
            />
          }
        >
          <Summary
            embedded
            onShowAssumptions={() => {
              setBreakdownOpen(false);
              showAssumptions();
            }}
          />
        </Dialog>
      )}
      {canUndo && (
        <Snackbar
          message="Configuration reset"
          actionText="Undo"
          onAction={() => {
            pushHistory();
            undoReset();
          }}
          onClose={dismissUndo}
        />
      )}
    </FloorplanFrame>
  );
}

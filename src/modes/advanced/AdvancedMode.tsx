import { useEffect, useState } from 'react';
import { useAtom, useAtomValue, useSetAtom } from 'jotai';
import { renderFinished } from '@ui5/webcomponents-base/dist/Render.js';
import { Bar, DynamicPage } from '@ui5/webcomponents-react';
import { ANCHORS } from '../../components/anchors';
import Configurator from '../../components/Configurator/Configurator';
import ProvisionSection from '../../components/Configurator/ProvisionSection';
import ExportButtons from '../../components/Summary/ExportButtons';
import Summary from '../../components/Summary/Summary';
import { HERO_LABELS } from '../../components/Summary/heroLabels';
import LegalDisclaimer from '../../components/PageLayout/LegalDisclaimer';
import AssumptionsPanel from '../../components/PageLayout/AssumptionsPanel';
import FloorplanFrame from '../../components/PageLayout/FloorplanFrame';
import { LinkProblemStrip } from '../../components/PageLayout/PageTitle';
import Snackbar from '../../components/common/Snackbar';
import Button from '../../ui/actions/Button';
import Tabs from '../../ui/fields/Tabs';
import Select from '../../ui/fields/Select';
import Dialog from '../../ui/overlays/Dialog';
import { EstimateOutput } from '../../ui/EstimateOutput';
import {
  estimateViewAtom,
  hasNetworkPreviewAtom,
  networkPreviewAtom,
  NO_NETWORK_PREVIEW,
} from '../../state/architecture';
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
import { costPrecisionAtom } from '../../state/displaySettings';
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
  const precision = useAtomValue(costPrecisionAtom);
  return (
    <EstimateOutput
      slot={slot}
      className="advanced-footer-price"
      aria-label="Current estimate"
      value={formatEstimate(
        HERO_LABELS[scenario],
        totalCosts,
        period.unit,
        precision,
      )}
    >
      {scenario === 'max' && 'Maximum: '}
      {scenario === 'min' && 'Minimum: '}
      <span id="total-in-currency">
        {formatCurrency(totalCosts.CC, precision)}
      </span>
      {' per '}
      {period.unit}
      <span className="visually-hidden">
        {' '}
        · {formatCU(totalCosts.CU, precision)}
      </span>
    </EstimateOutput>
  );
}

const sectionOptions = TABS.map(({ id, text }) => ({ value: id, label: text }));

// The last section can't scroll to the sticky strip until UI5 has rendered
// the expanded panel. Any open dialog also needs to restore focus first.
function focusExpandedSection(id: string) {
  requestAnimationFrame(() => {
    void renderFinished().then(() => {
      requestAnimationFrame(() =>
        scrollToElement(id, { block: 'start', focus: true }),
      );
    });
  });
}

// Scrolling updates the selection without opening a panel or moving focus.
function SectionNavigation({
  phone,
  onShowProvisioning,
}: {
  phone: boolean;
  onShowProvisioning: () => void;
}) {
  const Navigation = phone ? Select : Tabs;
  const [activeSection, setActiveSection] = useActiveSection();
  const goToSection = (id: string) => {
    setActiveSection(id);
    if (id === ANCHORS.provision) {
      onShowProvisioning();
      focusExpandedSection(id);
      return;
    }
    scrollToElement(id, { block: 'start', focus: true });
  };

  return (
    <nav className="advanced-tabs" aria-label="Configuration sections">
      <Navigation
        accessibleName="Configuration section"
        value={activeSection}
        options={sectionOptions}
        onChange={goToSection}
      />
    </nav>
  );
}

export default function AdvancedMode() {
  const snapshot = useAtomValue(configSnapshotAtom);
  const [scenario, setScenario] = useAtom(selectedScenarioAtom);
  const reset = useSetAtom(resetWithHistoryAtom);
  const dismissUndo = useSetAtom(dismissResetUndoAtom);
  const canUndo = useAtomValue(canUndoResetAtom);
  const hasPreview = useAtomValue(hasNetworkPreviewAtom);
  const setPreview = useSetAtom(networkPreviewAtom);
  const setView = useSetAtom(estimateViewAtom);
  // Scenario inspection and the diagram preview belong to Advanced only.
  useEffect(
    () => () => {
      setScenario('estimated');
      setPreview(NO_NETWORK_PREVIEW);
      setView('pricing');
    },
    [setScenario, setPreview, setView],
  );
  const [provisionOpen, setProvisionOpen] = useState(false);
  const [assumptionsOpen, setAssumptionsOpen] = useState(false);
  const compact = useMediaQuery('(max-width: 960px)');
  const phone = useMediaQuery('(max-width: 600px)');
  const [breakdownOpen, setBreakdownOpen] = useState(false);
  if (!compact && breakdownOpen) setBreakdownOpen(false);

  const showAssumptions = () => {
    setBreakdownOpen(false);
    setAssumptionsOpen(true);
    focusExpandedSection(ANCHORS.assumptions);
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
          <SectionNavigation
            phone={phone}
            onShowProvisioning={() => setProvisionOpen(true)}
          />
          <ExportButtons
            compact={phone}
            resetDisabled={
              isDefaultSnapshot(snapshot) &&
              scenario === 'estimated' &&
              !hasPreview
            }
            onReset={() => reset('reset')}
          />
        </div>
        <div className="advanced-content">
          <LinkProblemStrip />
          <div className="page-grid">
            <div className="page-config">
              <Configurator />
              <ProvisionSection
                open={provisionOpen}
                onOpenChange={setProvisionOpen}
              />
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

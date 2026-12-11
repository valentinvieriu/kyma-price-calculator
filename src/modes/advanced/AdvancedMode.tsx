import { useEffect, useRef, useState } from 'react';
import { useAtom, useAtomValue, useSetAtom } from 'jotai';
import {
  Bar,
  Button,
  Dialog,
  DynamicPage,
  DynamicPageTitle,
  Tab,
  TabContainer,
} from '@ui5/webcomponents-react';
import Configurator from '../../components/Configurator/Configurator';
import ExportButtons from '../../components/Summary/ExportButtons';
import Summary from '../../components/Summary/Summary';
import AssumptionsPanel from '../../components/PageLayout/AssumptionsPanel';
import FloorplanFrame from '../../components/PageLayout/FloorplanFrame';
import {
  LinkProblemStrip,
  usePageTitle,
} from '../../components/PageLayout/PageTitle';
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
import { clusterResources } from '../../calculatorFunctions/resources/calculateResources';
import {
  canScaleAtom,
  costRangeAtom,
  machineSetupsAtom,
} from '../../state/costState';
import { formatCost, formatCurrency, formatNumber } from '../../utils/format';
import useMediaQuery from '../../components/common/useMediaQuery';
import { useDocumentTitle } from '../../utils/documentTitle';
import './AdvancedMode.css';

// Four tabs for the six sections, to jump to them: the page is long. A tab
// also stays marked while a section it covers is being read: the Cluster
// picture shows the pools, and Storage and Services are read together.
const TABS = [
  {
    id: 'node-pools-section',
    text: 'Node Pools',
    covers: ['node-pools-section', 'cluster-section'],
  },
  {
    id: 'storage-section',
    text: 'Storage and Services',
    covers: ['storage-section', 'services-section'],
  },
  { id: 'billing-section', text: 'Billing', covers: ['billing-section'] },
  {
    id: 'provision-section',
    text: 'Provisioning',
    covers: ['provision-section'],
  },
];

// The sections in the order of the page, each with the tab that covers it.
const SECTIONS = TABS.flatMap(({ id, covers }) =>
  covers.map((section) => ({ id: section, tab: id })),
);

// The tab strip (45px) that stays below the title at the top of the page.
const TABS_HEIGHT = 45;

// The title's height is measured at runtime into a variable on the floorplan.
function stickyHeight() {
  const floorplan = document.querySelector('.floorplan');
  const title = floorplan
    ? parseFloat(
        getComputedStyle(floorplan).getPropertyValue('--kpc-title-height'),
      )
    : NaN;
  return (Number.isFinite(title) ? title : 76) + TABS_HEIGHT;
}

// The tab of the section being read follows the scroll.
function useActiveSection() {
  const [active, setActive] = useState(TABS[0].id);
  const holdUntil = useRef(0);
  useEffect(() => {
    let scroller: HTMLElement | null = null;
    let frame = 0;
    // The section whose top has passed just below the sticky title and tabs;
    // the first one before any has.
    const update = () => {
      // A tab that was just clicked keeps its mark while the page scrolls to
      // it, even when the page ends before the section reaches the top.
      if (Date.now() < holdUntil.current || !scroller) return;
      const line = scroller.getBoundingClientRect().top + 190;
      let current = SECTIONS[0].tab;
      for (const { id, tab } of SECTIONS) {
        const element = document.getElementById(id);
        if (element && element.getBoundingClientRect().top <= line) {
          current = tab;
        }
      }
      // At the very end the last sections can never reach the line, so the
      // tab with most of the visible page wins instead of the last one.
      if (
        scroller.scrollTop + scroller.clientHeight >=
        scroller.scrollHeight - 4
      ) {
        const bounds = scroller.getBoundingClientRect();
        // The sticky title and tabs cover the top of the scroller.
        const top = bounds.top + stickyHeight();
        const area = new Map<string, number>();
        for (const { id, tab } of SECTIONS) {
          const rect = document.getElementById(id)?.getBoundingClientRect();
          if (!rect) continue;
          const visible =
            Math.min(rect.bottom, bounds.bottom) - Math.max(rect.top, top);
          if (visible > 0) area.set(tab, (area.get(tab) ?? 0) + visible);
        }
        let best = 0;
        for (const [tab, visible] of area) {
          if (visible > best) {
            best = visible;
            current = tab;
          }
        }
      }
      setActive(current);
    };
    // The page's scroller lives in the dynamic page's shadow root, which
    // exists a moment after this component mounts.
    const attach = () => {
      scroller =
        document
          .querySelector('.advanced-page')
          ?.shadowRoot?.querySelector<HTMLElement>(
            '.ui5-dynamic-page-scroll-container',
          ) ?? null;
      if (scroller)
        scroller.addEventListener('scroll', update, { passive: true });
      else frame = requestAnimationFrame(attach);
    };
    attach();
    return () => {
      cancelAnimationFrame(frame);
      scroller?.removeEventListener('scroll', update);
    };
  }, []);
  const choose = (id: string) => {
    holdUntil.current = Date.now() + 1200;
    setActive(id);
  };
  return [active, choose] as const;
}

// The total of the inspected autoscaling scenario with its billing period,
// named when it is not the estimate: "Maximum: 5.184,00 € per month".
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

// The page's key figures for the title: the total of the inspected scenario
// with its range, and the size of the cluster. (The Capacity Units are in the
// breakdown card.)
function TitleFigures() {
  const machines = useAtomValue(machineSetupsAtom);
  const range = useAtomValue(costRangeAtom);
  const canScale = useAtomValue(canScaleAtom);
  const { prefix, total, per } = useTotalFigure();
  const min = clusterResources(machines);
  const max = clusterResources(machines, 'max');
  const nodes =
    max.nodes > min.nodes
      ? `${formatNumber(min.nodes)}–${formatNumber(max.nodes)}`
      : formatNumber(min.nodes);
  return (
    <>
      {prefix}
      <strong id="total-in-currency">{total}</strong>
      {per}
      {canScale &&
        ` · ${formatCost(range.min.CC)} – ${formatCurrency(range.max.CC)} with autoscaling`}
      {` · ${nodes} ${nodes === '1' ? 'node' : 'nodes'}`}
    </>
  );
}

// One line for a phone: the range is in the Cost Breakdown dialog.
function CompactFigures() {
  const { prefix, total, per } = useTotalFigure();
  return (
    <>
      {prefix}
      <strong id="total-in-currency">{total}</strong>
      {per}
    </>
  );
}

// The phone footer's total.
function FooterTotal() {
  const { prefix, total, per } = useTotalFigure();
  return (
    <span className="advanced-footer-price">
      {prefix}
      {total}
      {per}
    </span>
  );
}

// Every option of the cluster next to a live estimate, for experimenting.
// A dynamic page without a header band: the figures stay in the title, the
// inputs scroll below, and the breakdown stays beside them (below them on a
// phone).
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
  const { header, snappedHeading, subHeader, actionsBar } = usePageTitle({
    title: 'Cluster Configuration',
    figures: <TitleFigures />,
    compactFigures: <CompactFigures />,
    actions: <ExportButtons />,
    onReset: reset,
    resetDisabled: isDefaultSnapshot(snapshot) && scenario === 'estimated',
  });

  return (
    <FloorplanFrame>
      <DynamicPage
        className="advanced-page"
        hidePinButton
        showFooter={compact}
        footerArea={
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
        }
        titleArea={
          <DynamicPageTitle
            heading={header}
            subheading={subHeader}
            snappedHeading={snappedHeading}
            actionsBar={actionsBar}
          />
        }
      >
        <TabContainer
          className="advanced-tabs"
          collapsed
          onTabSelect={(event) => {
            const id = event.detail.tab.dataset.target;
            if (id) goToSection(id);
          }}
        >
          {TABS.map(({ id, text }) => (
            <Tab
              key={id}
              data-target={id}
              text={text}
              selected={activeSection === id}
            />
          ))}
        </TabContainer>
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

import { ComponentType, lazy, Suspense } from 'react';
import { useAtomValue } from 'jotai';
import { setTheme } from '@ui5/webcomponents-base/dist/config/Theme.js';
import '@ui5/webcomponents-react/dist/Assets.js';
import './App.css';
import './components/PageLayout/Page.css';
import Navbar from './components/Navigation/Navbar';
import { SettingsProvider } from './components/Settings/SettingsDialog';
import FloorplanFrame from './components/PageLayout/FloorplanFrame';
import { Mode } from './modes/modes';
import { modeAtom } from './state/modeState';

void setTheme('sap_horizon');

// One view per mode, each loaded when it is first opened: a link into the
// explanation does not download the configurator, and the other way round.
const views: Record<Mode, ComponentType> = {
  simple: lazy(() => import('./modes/simple/SimpleMode')),
  advanced: lazy(() => import('./modes/advanced/AdvancedMode')),
  explain: lazy(() => import('./modes/explain/ExplainMode')),
  'explain-examples': lazy(
    () => import('./modes/explain/examples/ExamplesPage'),
  ),
};

// What shows while a mode's view loads: the shape of that mode's floorplan,
// in the same frame, so nothing jumps when the page arrives. Guided shows its
// steps and then the cards, Advanced its strip of tabs, Explain its heading
// and the columns of its cards.
function PageSkeleton({ mode }: { mode: Mode }) {
  return (
    <FloorplanFrame>
      <div className="skeleton" aria-hidden="true">
        {mode === 'advanced' && <div className="skeleton-tabs" />}
        {mode === 'explain' ? (
          <div className="skeleton-content">
            <div className="skeleton-heading">
              <div className="skeleton-bar skeleton-bar--title" />
              <div className="skeleton-bar skeleton-bar--subtitle" />
            </div>
            <div className="page-grid">
              <div className="kpc-stack">
                <div className="skeleton-card skeleton-card--tall" />
                <div className="skeleton-card" />
              </div>
              <div className="skeleton-card skeleton-card--tall" />
            </div>
          </div>
        ) : (
          <div className="skeleton-content page-grid">
            {/* Guided: the wizard bar sits in the first column, above the card. */}
            {mode === 'simple' ? (
              <div className="kpc-stack">
                <div className="skeleton-steps">
                  {[0, 1, 2, 3].map((step) => (
                    <span key={step} className="skeleton-step" />
                  ))}
                </div>
                <div className="skeleton-card skeleton-card--tall" />
              </div>
            ) : (
              <div className="skeleton-card skeleton-card--tall" />
            )}
            <div className="skeleton-card" />
          </div>
        )}
      </div>
    </FloorplanFrame>
  );
}

export default function App() {
  const mode = useAtomValue(modeAtom);
  const View = views[mode];

  return (
    <div className="App">
      <SettingsProvider>
        <Navbar />
        <main>
          <Suspense fallback={<PageSkeleton mode={mode} />}>
            <View />
          </Suspense>
        </main>
      </SettingsProvider>
    </div>
  );
}

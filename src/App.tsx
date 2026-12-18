import { ComponentType, lazy, Suspense } from 'react';
import { useAtomValue } from 'jotai';
import { setTheme } from '@ui5/webcomponents-base/dist/config/Theme.js';
import '@ui5/webcomponents-react/dist/Assets.js';
import './App.css';
import './components/PageLayout/Page.css';
import Navbar from './components/Navigation/Navbar';
import { SettingsProvider } from './components/Settings/SettingsDialog';
import FloorplanFrame from './components/PageLayout/FloorplanFrame';
import Home from './modes/home/Home';
import type { Mode } from './modes/modes';
import { modeAtom } from './state/modeState';

void setTheme('sap_horizon');

// Keep the entry page small. Each calculator loads on its first visit.
const views: Record<Mode, ComponentType> = {
  home: Home,
  simple: lazy(() => import('./modes/simple/SimpleMode')),
  advanced: lazy(() => import('./modes/advanced/AdvancedMode')),
  explain: lazy(() => import('./modes/explain/ExplainMode')),
  'explain-examples': lazy(
    () => import('./modes/explain/examples/ExamplesPage'),
  ),
};

function PageSkeleton({ mode }: { mode: Mode }) {
  return (
    <FloorplanFrame>
      <div className="skeleton" aria-hidden="true">
        {mode === 'advanced' && <div className="skeleton-tabs" />}
        <div className="skeleton-content">
          {(mode === 'simple' || mode === 'explain') && (
            <div className="skeleton-heading">
              <div className="skeleton-bar skeleton-bar--title" />
              {mode === 'explain' && (
                <div className="skeleton-bar skeleton-bar--subtitle" />
              )}
            </div>
          )}
          <div className="page-grid">
            <div className="kpc-stack">
              <div className="skeleton-card skeleton-card--tall" />
              <div className="skeleton-card" />
            </div>
            <div className="skeleton-card skeleton-card--tall" />
          </div>
        </div>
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

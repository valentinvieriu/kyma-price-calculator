import React from 'react';
import ReactDOM from 'react-dom/client';
import '@ui-sdk/core/layer.css';
import './components/common/tokens.css';
import './ui/patterns.css';
import { BrowserTools } from './ui/agent/bridge';
import './index.css';
import { ThemeProvider } from '@ui5/webcomponents-react';
import '@ui5/webcomponents-icons/dist/AllIcons.js';
// The SAP set has no machine, chip or disk glyph; these are the ones the
// kind badges and Cluster Total use (see kindIdentity.ts).
import '@ui5/webcomponents-icons-business-suite/dist/multi-container.js';
import '@ui5/webcomponents-icons-business-suite/dist/container.js';
import '@ui5/webcomponents-icons-tnt/dist/system-2.js';
import '@ui5/webcomponents-icons-tnt/dist/data-store.js';
import { getDefaultStore } from 'jotai';
import App from './App';
import { syncConfigWithUrl } from './state/urlSync';
import './print.css';

// Restore a shared estimate before the first render, then keep the URL current.
const stopSync = syncConfigWithUrl(getDefaultStore());

type RootElement = Element | DocumentFragment;

const root = ReactDOM.createRoot(
  document.getElementById('root') as RootElement,
);
root.render(
  <React.StrictMode>
    <ThemeProvider>
      <BrowserTools />
      <App />
    </ThemeProvider>
  </React.StrictMode>,
);

import.meta.hot?.dispose(() => {
  root.unmount();
  stopSync();
});

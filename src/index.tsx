import React from 'react';
import ReactDOM from 'react-dom/client';
import '@ui-sdk/core/layer.css';
import './components/common/tokens.css';
import './ui/patterns.css';
import { BrowserTools } from './ui/agent/bridge';
import './index.css';
import { ThemeProvider } from '@ui5/webcomponents-react';
import '@ui5/webcomponents-icons/dist/AllIcons.js';
// Extra glyphs for the cluster resources and architecture diagram.
import '@ui5/webcomponents-icons-business-suite/dist/multi-container.js';
import '@ui5/webcomponents-icons-business-suite/dist/container.js';
import '@ui5/webcomponents-icons-tnt/dist/system-2.js';
import '@ui5/webcomponents-icons-tnt/dist/data-store.js';
import '@ui5/webcomponents-icons-tnt/dist/private-cloud.js';
import { getDefaultStore } from 'jotai';
import App from './App';
import { syncConfigWithUrl } from './state/urlSync';
import './print.css';

document.body.classList.add('ui5-content-density-compact');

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

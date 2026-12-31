// @vitest-environment jsdom
// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import { afterEach, expect, onTestFinished, test, vi } from 'vite-plus/test';
import { modeAtom } from '../../state/modeState';
import { syncConfigWithUrl } from '../../state/urlSync';
import { recommendationAtom } from '../../state/recommendationState';
import { provisioningTargetAtom } from '../../state/nodes/provisioningState';
import Home from './Home';

vi.mock('../../utils/pageScroller', () => ({ scrollPageToTop: vi.fn() }));

function openHome(store = createStore()) {
  onTestFinished(syncConfigWithUrl(store));
  render(
    <Provider store={store}>
      <Home />
    </Provider>,
  );
  return store;
}

afterEach(() => {
  cleanup();
  history.replaceState(null, '', '/');
});

test('Continue Without Applications goes to advanced with no recommendation', () => {
  const store = openHome();
  fireEvent.click(screen.getByLabelText('Start from Scratch'));
  expect(store.get(modeAtom)).toBe('advanced');
  expect(store.get(recommendationAtom)).toBeNull();
});

test('Use These Applications does nothing without apps', () => {
  const store = openHome();
  fireEvent.click(screen.getByLabelText('Start with This Setup'));
  expect(store.get(modeAtom)).toBe('home');
});

test('Filling in a description example enables Use These Applications', () => {
  const store = openHome();
  fireEvent.click(screen.getByLabelText('Description'));
  fireEvent.click(screen.getByLabelText('Start with This Setup'));
  expect(store.get(modeAtom)).toBe('advanced');
});

test('Use These Applications applies recommendation and goes to advanced', () => {
  const store = openHome();
  fireEvent.click(screen.getByLabelText('Description'));
  fireEvent.click(screen.getByLabelText('Start with This Setup'));
  expect(store.get(modeAtom)).toBe('advanced');
  const rec = store.get(recommendationAtom);
  expect(rec).not.toBeNull();
  expect(rec!.appCount).toBeGreaterThan(0);
  expect(rec!.nodes).toBeGreaterThan(0);
});

test('a region picker appears only once a provider is chosen', () => {
  const store = createStore();
  openHome(store);
  // The cluster card, and its pickers, appear once the description has apps.
  fireEvent.click(screen.getByLabelText('Description'));
  const select = (name: string) =>
    document.querySelector(`ui5-select[accessible-name="${name}"]`);
  // No vendor yet: the cluster is unpinned and only the provider picker shows.
  expect(select('Cloud provider')).toBeTruthy();
  expect(select('Region')).toBeNull();
  act(() =>
    store.set(provisioningTargetAtom, { plan: 'aws', region: 'eu-central-1' }),
  );
  expect(select('Region')).toBeTruthy();
});

test('a chosen provider carries into advanced', () => {
  const store = createStore();
  store.set(provisioningTargetAtom, { plan: 'aws', region: 'eu-central-1' });
  openHome(store);
  fireEvent.click(screen.getByLabelText('Description'));
  fireEvent.click(screen.getByLabelText('Start with This Setup'));
  expect(store.get(modeAtom)).toBe('advanced');
  expect(store.get(provisioningTargetAtom)).toEqual({
    plan: 'aws',
    region: 'eu-central-1',
  });
});

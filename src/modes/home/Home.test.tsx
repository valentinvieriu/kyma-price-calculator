// @vitest-environment jsdom
// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import { afterEach, expect, onTestFinished, test, vi } from 'vite-plus/test';
import { modeAtom } from '../../state/modeState';
import { syncConfigWithUrl } from '../../state/urlSync';
import { recommendationAtom } from '../../state/recommendationState';
import Home from './Home';

vi.mock('../../utils/pageScroller', () => ({ scrollPageToTop: vi.fn() }));

function openHome() {
  const store = createStore();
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
  fireEvent.click(screen.getByLabelText('Build from This Definition'));
  expect(store.get(modeAtom)).toBe('home');
});

test('Filling in a description example enables Use These Applications', () => {
  const store = openHome();
  fireEvent.click(screen.getByLabelText('Description'));
  fireEvent.click(screen.getByLabelText('Build from This Definition'));
  expect(store.get(modeAtom)).toBe('advanced');
});

test('Use These Applications applies recommendation and goes to advanced', () => {
  const store = openHome();
  fireEvent.click(screen.getByLabelText('Description'));
  fireEvent.click(screen.getByLabelText('Build from This Definition'));
  expect(store.get(modeAtom)).toBe('advanced');
  const rec = store.get(recommendationAtom);
  expect(rec).not.toBeNull();
  expect(rec!.appCount).toBeGreaterThan(0);
  expect(rec!.nodes).toBeGreaterThan(0);
});

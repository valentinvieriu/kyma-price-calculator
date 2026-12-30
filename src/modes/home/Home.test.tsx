// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createStore, Provider } from 'jotai';
import { afterEach, expect, onTestFinished, test, vi } from 'vite-plus/test';
import { modeAtom } from '../../state/modeState';
import { syncConfigWithUrl } from '../../state/urlSync';
import { guidedAnswersAtom, startingAnswers } from '../simple/guidedState';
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

test('Home opens the application list in one history entry', async () => {
  const store = openHome();
  expect(screen.queryByText(/Cloud Foundry/)).toBeNull();
  const button = screen.getByRole('button', { name: 'Define Applications' });
  const before = history.length;
  await userEvent.setup().click(button);
  expect(store.get(modeAtom)).toBe('simple');
  expect(store.get(guidedAnswersAtom)).toEqual(startingAnswers('new'));
  expect(location.hash).toContain('#mode=simple&guide=');
  expect(history.length).toBe(before + 1);
});

test('Open Advanced skips the questions', async () => {
  const store = openHome();
  await userEvent
    .setup()
    .click(
      screen.getByRole('button', { name: 'Define Cluster Configuration' }),
    );
  expect(store.get(modeAtom)).toBe('advanced');
  expect(store.get(guidedAnswersAtom)).toBeNull();
  expect(location.hash).toBe('#mode=advanced');
});

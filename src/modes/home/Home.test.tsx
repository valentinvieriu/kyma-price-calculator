// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createAgent } from '@ui-sdk/react/agent';
import type { ListItemStandardDomRef } from '@ui5/webcomponents-react/ListItemStandard';
import { createStore, Provider } from 'jotai';
import { afterEach, expect, onTestFinished, test, vi } from 'vite-plus/test';
import { modeAtom } from '../../state/modeState';
import { syncConfigWithUrl } from '../../state/urlSync';
import { allow, pageAgent } from '../../ui/agent/policy';
import { guidedAnswersAtom, startingAnswers } from '../simple/guidedState';
import Home from './Home';

vi.mock('../../utils/pageScroller', () => ({ scrollPageToTop: vi.fn() }));
const agent = pageAgent(createAgent({ allow }));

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

test('only the two Guided origins and Advanced are offered at Home', async () => {
  const store = openHome();
  const [choice, advanced] = agent.snapshot();
  expect(agent.snapshot().map((item) => item.label)).toEqual([
    'Starting point',
    'Open Advanced',
  ]);
  expect(choice.items?.map((item) => item.value)).toEqual([
    'cloud-foundry',
    'new',
  ]);
  const select = (value: string) =>
    agent.act({
      steps: [{ ref: choice.ref, action: 'setValue', args: [value] }],
    });
  expect((await select('explain-examples')).ok).toBe(false);
  expect(store.get(modeAtom)).toBe('home');
  expect(advanced.actions).toEqual(['press']);
  const before = history.length;
  expect((await select('cloud-foundry')).ok).toBe(true);
  expect(store.get(modeAtom)).toBe('simple');
  expect(store.get(guidedAnswersAtom)).toEqual(
    startingAnswers('cloud-foundry'),
  );
  expect(location.hash).toContain('#mode=simple&guide=');
  expect(history.length).toBe(before + 1);
});

test('Enter on a Guided row starts that workload', async () => {
  const store = openHome();
  const row = screen
    .getByLabelText('Starting point')
    .querySelector<ListItemStandardDomRef>('ui5-li[data-value="new"]')!;
  await row.focus();
  fireEvent.keyDown(row.getFocusDomRef()!, { key: 'Enter' });
  expect(store.get(guidedAnswersAtom)).toEqual(startingAnswers('new'));
  expect(store.get(modeAtom)).toBe('simple');
});

test('Open Advanced skips the questions', async () => {
  const store = openHome();
  await userEvent.setup().click(screen.getByText('Open Advanced'));
  expect(store.get(modeAtom)).toBe('advanced');
  expect(store.get(guidedAnswersAtom)).toBeNull();
  expect(location.hash).toBe('#mode=advanced');
});

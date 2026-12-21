// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createAgent } from '@ui-sdk/react/agent';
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

test('Home opens the application list in one history entry', async () => {
  const store = openHome();
  const [guided, advanced] = agent.snapshot();
  expect(agent.snapshot().map((item) => item.label)).toEqual([
    'Open Guided',
    'Open Advanced',
  ]);
  expect(screen.queryByText(/Cloud Foundry/)).toBeNull();
  expect(guided.actions).toEqual(['press']);
  expect(advanced.actions).toEqual(['press']);
  const before = history.length;
  expect(
    await agent.act({
      steps: [{ ref: guided.ref, action: 'press', args: [] }],
    }),
  ).toMatchObject({ ok: true });
  expect(store.get(modeAtom)).toBe('simple');
  expect(store.get(guidedAnswersAtom)).toEqual(startingAnswers('new'));
  expect(location.hash).toContain('#mode=simple&guide=');
  expect(history.length).toBe(before + 1);
});

test('Open Advanced skips the questions', async () => {
  const store = openHome();
  await userEvent.setup().click(screen.getByText('Open Advanced'));
  expect(store.get(modeAtom)).toBe('advanced');
  expect(store.get(guidedAnswersAtom)).toBeNull();
  expect(location.hash).toBe('#mode=advanced');
});

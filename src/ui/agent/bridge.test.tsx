// @vitest-environment jsdom
import { act, cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider, createStore } from 'jotai';
import { afterEach, expect, test, vi } from 'vite-plus/test';
import type { AgentComponent } from '@ui-sdk/react/agent';
import { BrowserTools } from './bridge';
import BillingSection from '../../components/Configurator/BillingSection';
import Summary from '../../components/Summary/Summary';
import { syncConfigWithUrl } from '../../state/urlSync';
import { timeConsumptionState } from '../../state/additionalConfig/timeConsumptionState';
import { nfsGiBQuantityState } from '../../state/storage/nfsGiBQuantityState';
import { activeScenarioCategoriesAtom } from '../../state/scenarioState';
import { formatCU, formatCurrency } from '../../utils/format';

vi.mock('@ui5/webcomponents-react', () =>
  Object.fromEntries(
    ['Card', 'Title', 'ObjectStatus', 'Icon'].map((name) => [
      name,
      'ui5-' + name.toLowerCase(),
    ]),
  ),
);

type Tool = { name: string; execute: (input: object) => Promise<unknown> };

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(document, 'modelContext');
});

test('WebMCP and the keyboard edit the same live estimate and reloadable URL', async () => {
  const tools = new Map<string, Tool>();
  Object.assign(document, {
    modelContext: {
      async registerTool(tool: Tool, { signal }: { signal: AbortSignal }) {
        tools.set(tool.name, tool);
        signal.addEventListener('abort', () => tools.delete(tool.name));
      },
    },
  });
  history.replaceState(null, '', '#mode=advanced');
  const store = createStore();
  const stop = syncConfigWithUrl(store);
  const user = userEvent.setup();
  const view = render(
    <Provider store={store}>
      <BrowserTools />
      <BillingSection />
      <Summary />
    </Provider>,
  );
  const run = (name: string, input: object = {}) =>
    tools.get(name)!.execute(input);
  const find = async (input: object) =>
    ((await run('query', input)) as AgentComponent[])[0];
  expect([...tools.keys()].toSorted()).toEqual(['act', 'query', 'snapshot']);
  const preset = await find({ text: 'Running time presets' });
  expect(preset.actions).toEqual(['setValue']);
  const week = (await find({ within: preset.ref })).items!.find(
    ({ label }) => label === '1 Week',
  )!;
  screen.getByRole('radio', { name: '1 Month' }).focus();
  await user.keyboard('{ArrowLeft}');
  expect(store.get(timeConsumptionState)).toBe(168);
  const weekly = store.get(activeScenarioCategoriesAtom).totalCosts;
  const hash = location.hash;
  act(() => store.set(timeConsumptionState, 37));
  expect(
    within(
      screen.getByRole('radiogroup', { name: 'Running time presets' }),
    ).queryAllByRole('radio', { checked: true }),
  ).toHaveLength(0);
  expect(
    await run('act', {
      steps: [{ ref: preset.ref, action: 'setValue', args: [week.value] }],
    }),
  ).toMatchObject({ ok: true });
  expect(location.hash).toBe(hash);
  expect(store.get(activeScenarioCategoriesAtom).totalCosts).toEqual(weekly);
  const answer = await find({ kind: 'estimate' });
  expect(answer.actions).toEqual([]);
  expect(answer.value).toContain(formatCU(weekly.CU));
  expect(answer.value).toContain(formatCurrency(weekly.CC));
  expect(answer.value).toContain('week');
  expect(await run('snapshot')).toContainEqual(answer);
  stop();
  const restored = createStore();
  const disconnect = syncConfigWithUrl(restored);
  expect(restored.get(timeConsumptionState)).toBe(168);
  expect(restored.get(activeScenarioCategoriesAtom).totalCosts).toEqual(weekly);
  disconnect();
  view.unmount();
  expect(tools.size).toBe(0);
});

test('Cost Flow exposes only the foreground dialog until Escape', async () => {
  const tools = new Map<string, Tool>();
  Object.assign(document, {
    modelContext: {
      registerTool(tool: Tool) {
        tools.set(tool.name, tool);
      },
      unregisterTool(name: string) {
        tools.delete(name);
      },
    },
  });
  const user = userEvent.setup();
  const store = createStore();
  store.set(nfsGiBQuantityState, 32);
  const view = render(
    <Provider store={store}>
      <BrowserTools />
      <BillingSection />
      <Summary />
    </Provider>,
  );
  const run = (name: string, input: object = {}) =>
    tools.get(name)!.execute(input);
  const flow = screen.getByRole('button', { name: 'Cost Flow' });
  flow.focus();
  await user.keyboard('{Enter}');
  expect(await screen.findByRole('dialog')).toBeTruthy();
  const foreground = (await run('snapshot')) as AgentComponent[];
  expect(foreground.map(({ component }) => component)).toEqual(['dialog']);
  expect(await run('query', { kind: 'estimate' })).toEqual([]);
  const result = await run('act', {
    steps: [{ ref: 'Running time presets', action: 'setValue', args: ['168'] }],
  });
  expect(result).toMatchObject({ ok: false, values: {} });
  expect(store.get(timeConsumptionState)).toBe(720);
  await user.keyboard('{Escape}');
  expect(document.activeElement).toBe(flow);
  expect(await run('query', { kind: 'estimate' })).toHaveLength(1);
  view.unmount();
  expect(tools.size).toBe(0);
});

test('missing or refused WebMCP never blocks ordinary input', async () => {
  const store = createStore();
  const user = userEvent.setup();
  const view = render(
    <Provider store={store}>
      <BrowserTools />
      <BillingSection />
    </Provider>,
  );
  await user.click(screen.getByRole('radio', { name: '1 Day' }));
  expect(store.get(timeConsumptionState)).toBe(24);
  Object.assign(document, {
    modelContext: {
      registerTool: () => {
        throw new Error('registration refused');
      },
    },
  });
  view.rerender(
    <Provider store={store}>
      <BrowserTools key="refused" />
      <BillingSection />
    </Provider>,
  );
  await user.click(screen.getByRole('radio', { name: '1 Week' }));
  expect(store.get(timeConsumptionState)).toBe(168);
});

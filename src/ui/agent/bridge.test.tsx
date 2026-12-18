// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider, createStore } from 'jotai';
import { afterEach, expect, test, vi } from 'vite-plus/test';
import type { AgentComponent } from '@ui-sdk/react/agent';
import type { ButtonDomRef } from '@ui5/webcomponents-react/Button';
import type { SegmentedButtonItemDomRef } from '@ui5/webcomponents-react/SegmentedButtonItem';
import { BrowserTools } from './bridge';
import { SettingsProvider } from '../../components/Settings/SettingsDialog';
import Summary from '../../components/Summary/Summary';
import { syncConfigWithUrl } from '../../state/urlSync';
import { timeConsumptionState } from '../../state/additionalConfig/timeConsumptionState';
import { storageItemsState } from '../../state/storage/storageItems';
import { storageOf } from '../../test/estimateFixtures';
import { activeScenarioCategoriesAtom } from '../../state/scenarioState';
import { modeAtom } from '../../state/modeState';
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
  const view = render(
    <Provider store={store}>
      <BrowserTools />
      <SettingsProvider>
        <Summary />
      </SettingsProvider>
    </Provider>,
  );
  const run = (name: string, input: object = {}) =>
    tools.get(name)!.execute(input);
  const find = async (input: object) =>
    ((await run('query', input)) as AgentComponent[])[0];
  expect([...tools.keys()].toSorted()).toEqual(['act', 'query', 'snapshot']);
  expect(await run('query', { text: 'Running time presets' })).toEqual([]);
  const edit = await find({ text: 'Edit Pricing' });
  expect(
    await run('act', { steps: [{ ref: edit.ref, action: 'press' }] }),
  ).toMatchObject({ ok: true });
  const preset = await find({ text: 'Running time presets' });
  expect(preset.actions).toEqual(['setValue']);
  const week = (await find({ within: preset.ref })).items!.find(
    ({ label }) => label === '1 Week',
  )!;
  const group = screen.getByLabelText('Running time presets');
  const weekButton = screen.getByText<SegmentedButtonItemDomRef>('1 Week');
  fireEvent.keyDown((await weekButton.getFocusDomRefAsync())!, {
    key: 'Enter',
  });
  expect(store.get(timeConsumptionState)).toBe(168);
  const weekly = store.get(activeScenarioCategoriesAtom).totalCosts;
  const hash = location.hash;
  act(() => store.set(timeConsumptionState, 37));
  await waitFor(() => expect(group.querySelector('[selected]')).toBeNull());
  expect((await find({ within: preset.ref })).value).toBeNull();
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
  const settings = await find({ kind: 'dialog' });
  expect(
    await run('act', {
      steps: [{ ref: settings.ref, action: 'setOpen', args: [false] }],
    }),
  ).toMatchObject({ ok: true });
  expect(await find({ kind: 'estimate' })).toMatchObject({
    value: answer.value,
  });
  stop();
  const restored = createStore();
  const disconnect = syncConfigWithUrl(restored);
  expect(restored.get(timeConsumptionState)).toBe(168);
  expect(restored.get(activeScenarioCategoriesAtom).totalCosts).toEqual(weekly);
  disconnect();
  view.unmount();
  expect(tools.size).toBe(0);
});

test('How This Is Calculated exposes only the foreground dialog until Escape', async () => {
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
  store.set(modeAtom, 'advanced');
  store.set(storageItemsState, storageOf({ nfs: [32] }));
  const view = render(
    <Provider store={store}>
      <BrowserTools />
      <SettingsProvider>
        <Summary />
      </SettingsProvider>
    </Provider>,
  );
  const run = (name: string, input: object = {}) =>
    tools.get(name)!.execute(input);
  const flow = screen.getByLabelText<ButtonDomRef>('How This Is Calculated', {
    selector: 'ui5-button',
  });
  await flow.focus();
  await user.keyboard('{Enter}');
  await screen.findByLabelText('How This Is Calculated', {
    selector: 'ui5-dialog',
  });
  const foreground = (await run('snapshot')) as AgentComponent[];
  expect(foreground.map(({ component }) => component)).toEqual(['dialog']);
  expect(await run('query', { kind: 'estimate' })).toEqual([]);
  const result = await run('act', {
    steps: [{ ref: 'Edit Pricing', action: 'press' }],
  });
  expect(result).toMatchObject({ ok: false, values: {} });
  expect(store.get(timeConsumptionState)).toBe(720);
  await user.keyboard('{Escape}');
  await waitFor(() => expect(document.activeElement).toBe(flow));
  expect(await run('query', { kind: 'estimate' })).toHaveLength(1);
  view.unmount();
  expect(tools.size).toBe(0);
});

test('missing or refused WebMCP never blocks ordinary input', async () => {
  const store = createStore();
  store.set(modeAtom, 'advanced');
  const user = userEvent.setup();
  const view = render(
    <Provider store={store}>
      <BrowserTools />
      <SettingsProvider>
        <Summary />
      </SettingsProvider>
    </Provider>,
  );
  await user.click(screen.getByLabelText('Edit Pricing'));
  await user.click(screen.getByText('1 Day'));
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
      <SettingsProvider>
        <Summary />
      </SettingsProvider>
    </Provider>,
  );
  await user.click(screen.getByText('1 Week'));
  expect(store.get(timeConsumptionState)).toBe(168);
});

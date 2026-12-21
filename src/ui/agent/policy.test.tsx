// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import Button from '../actions/Button';
import { Input } from '@ui5/webcomponents-react/Input';
import { createAgent } from '@ui-sdk/react/agent';
import { getDefaultStore } from 'jotai';
import { afterEach, expect, test, vi } from 'vite-plus/test';
import { modeAtom } from '../../state/modeState';
import { EstimateOutput } from '../EstimateOutput';
import { allow, pageAgent } from './policy';

const agent = pageAgent(createAgent({ allow }));

afterEach(() => {
  cleanup();
  getDefaultStore().set(modeAtom, 'simple');
});

test('rejects invalid arguments and manual actions on the resolved target', () => {
  const target = {
    component: 'button',
    ref: 'c5',
    action: 'activate',
    args: [],
    label: 'Add Pool',
  };
  expect(allow(target)).toBe(true);
  for (const label of [
    'Reset',
    'Copy Link',
    'Delete',
    'Start Over',
    'Copy JSON',
    'Copy Pool JSON',
  ]) {
    expect(allow({ ...target, label })).toBe(false);
  }
  expect(allow({ ...target, confirm: 'Are you sure?' })).toBe(false);
  expect(allow({ ...target, args: ['Reset'] })).toBe(false);
  expect(allow({ ...target, component: 'menu' })).toBe(false);
  const number = {
    ...target,
    component: 'number-input',
    action: 'setValue',
    label: 'Running Hours',
  };
  for (const args of [[], [NaN], ['168'], [168, 1], [Infinity], [true]]) {
    expect(allow({ ...number, args })).toBe(false);
  }
  expect(allow({ ...number, args: [168] })).toBe(true);
  getDefaultStore().set(modeAtom, 'explain');
  expect(allow({ ...number, args: [168] })).toBe(false);
});

test('all tools omit private fields, previous pages and controls behind a modal', async () => {
  const reset = vi.fn();
  const app = render(
    <>
      <EstimateOutput
        aria-label="Previous estimate"
        value="sensitive previous value"
      >
        Previous
      </EstimateOutput>
      <Input
        aria-label="Private payload"
        data-agent-hidden
        value="sensitive import"
      />
    </>,
  );
  expect(agent.snapshot()).toHaveLength(1);
  app.rerender(
    <>
      <div inert>
        <EstimateOutput
          aria-label="Current estimate"
          value="sensitive background"
        >
          Background
        </EstimateOutput>
        <Button onClick={reset}>Review</Button>
      </div>
      <Button onClick={reset}>Reset</Button>
      <Button data-agent-hidden onClick={reset}>
        Add Pool
      </Button>
      <Button onClick={() => {}}>Close</Button>
    </>,
  );
  const snapshot = agent.snapshot();
  expect(snapshot.map(({ label }) => label)).toEqual(['Close']);
  expect(snapshot[0].actions).toEqual(['press']);
  expect(
    await agent.act({
      steps: [{ ref: snapshot[0].ref, action: 'activate' }],
    }),
  ).toMatchObject({ ok: false });
  expect(await agent.query({ kind: 'estimate' })).toEqual([]);
  expect(await agent.query({ closed: true })).toHaveProperty('error');
  for (const ref of ['Reset', 'Add Pool', 'Review']) {
    const result = await agent.act({ steps: [{ ref, action: 'press' }] });
    expect(result.ok).toBe(false);
    expect(JSON.stringify(result)).not.toContain('sensitive');
  }
  expect(reset).not.toHaveBeenCalled();
});

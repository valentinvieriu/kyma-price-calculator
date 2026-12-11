import { describe, expect, test } from 'vite-plus/test';
import { figureParts, FigureInput } from './figuresText';
import { guidedPlan, startingAnswers } from './guidedState';

const answers = startingAnswers('cloud-foundry');
const plan = guidedPlan(answers);
const input: FigureInput = {
  answers,
  plan,
  inSync: true,
  total: 100,
  range: { min: 80, max: 150 },
  canScale: false,
  resources: { nodes: 5, vcpus: 20, memoryGib: 80 },
  periodUnit: 'month',
  example: { plan, price: 99 },
};
const size = `${plan.nodes === 1 ? '1 machine' : `${plan.nodes} machines`} of ${plan.vmSize.vcpus} vCPU · ${plan.vmSize.memoryGib} GiB`;

describe('figureParts', () => {
  test('before a starting point it shows the example cluster', () => {
    const parts = figureParts({ ...input, answers: null });
    expect(parts.lead).toBe('Example: ');
    expect(parts.per).toBe(' per month');
    expect(parts.detail).toBe(` · ${size}`);
  });

  test('untouched answers still say example', () => {
    expect(figureParts(input).lead).toBe('Example: ');
  });

  test('changed answers show the price and the planned size', () => {
    const changed = { ...answers, dataGib: answers.dataGib + 50 };
    const parts = figureParts({ ...input, answers: changed });
    expect(parts.lead).toBe('');
    expect(parts.detail).toBe(` · ${size}`);
  });

  test('with autoscaling it adds the range', () => {
    const parts = figureParts({ ...input, canScale: true });
    expect(parts.detail).toMatch(/^ · .+ – .+ with autoscaling · /);
  });

  test('a peak above the plan names the machines at busy times', () => {
    const peaky = { ...answers, peakFactor: 3, loadPercent: 12 };
    const parts = figureParts({ ...input, answers: peaky });
    expect(parts.detail).toMatch(/, up to \d+ machines at busy times$/);
  });

  test('out of sync it describes the cluster as configured', () => {
    const parts = figureParts({ ...input, inSync: false });
    expect(parts.detail).toMatch(/ · 5 machines · 20 vCPU · 80 GiB$/);
    expect(parts.detail).not.toMatch(/busy times/);
  });

  test('the period unit is used in the label', () => {
    expect(figureParts({ ...input, periodUnit: 'year' }).per).toBe(' per year');
  });
});

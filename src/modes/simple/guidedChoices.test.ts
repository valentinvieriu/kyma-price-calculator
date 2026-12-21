import { describe, expect, test } from 'vite-plus/test';
import { loadChange, memoryLabel, modulesChange } from './guidedChoices';
import { GuidedAnswers, startingAnswers } from './guidedState';

const base: GuidedAnswers = {
  ...startingAnswers('new'),
  sizing: 'apps',
  apps: [
    { name: 'a', instances: 2, memoryMb: 1024 },
    { name: 'b', instances: 1, memoryMb: 512 },
  ],
  peakFactor: 1,
  loadPercent: 12,
  dataGib: 0,
  modules: 'default',
  redisTier: 'None',
};

describe('selections', () => {
  test('memory is labelled in MiB below one GiB, else GiB', () => {
    expect(memoryLabel(512)).toBe('512 MiB');
    expect(memoryLabel(2048)).toBe('2 GiB');
  });

  test('a load choice sets the share and makes a steady load peak', () => {
    expect(loadChange(base, 'steady')).toEqual({ peakFactor: 1 });
    expect(loadChange(base, '25')).toEqual({ loadPercent: 25, peakFactor: 2 });
    expect(loadChange({ ...base, peakFactor: 3 }, '25')).toEqual({
      loadPercent: 25,
      peakFactor: 3,
    });
    expect(loadChange(base, undefined)).toBeNull();
  });

  test('only known modules are accepted', () => {
    expect(modulesChange('minimal')).toEqual({ modules: 'minimal' });
    expect(modulesChange('default')).toEqual({ modules: 'default' });
    expect(modulesChange('other')).toBeNull();
    expect(modulesChange(undefined)).toBeNull();
  });
});

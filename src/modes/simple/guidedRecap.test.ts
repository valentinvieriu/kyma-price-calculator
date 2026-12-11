import { describe, expect, test } from 'vite-plus/test';
import {
  dataChange,
  loadChange,
  memoryLabel,
  modulesChange,
  recap,
  sizingChange,
  STEP,
  wholeGib,
} from './guidedRecap';
import { GuidedAnswers, GUIDED_LIMITS, startingAnswers } from './guidedState';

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

describe('recap', () => {
  test('lists the answers of a steady list of applications', () => {
    expect(recap(base)).toEqual([
      {
        section: STEP.apps,
        label: 'What You Run',
        value: '2 applications · 3 instances · 2,50 GiB',
      },
      {
        section: STEP.peaks,
        label: 'Busy Times',
        value: 'Steady load, one cluster size',
      },
      {
        section: STEP.extras,
        label: 'Data',
        value: 'No data on disk',
        none: true,
      },
      {
        section: STEP.extras,
        label: 'Kyma Modules',
        value: 'Istio, API Gateway and SAP BTP Operator',
        none: true,
      },
    ]);
  });

  test('uses the total, data, minimal modules and a Redis tier when given', () => {
    const lines = recap({
      ...base,
      sizing: 'total',
      memoryGib: 24,
      dataGib: 100,
      modules: 'minimal',
      redisTier: 'S',
    });
    expect(lines.map(({ value }) => value)).toEqual([
      '24 GiB of memory in total',
      'Steady load, one cluster size',
      '100 GiB on disk',
      'SAP BTP Operator Only',
      'S',
    ]);
    expect(lines.map(({ none }) => none)).toEqual([
      undefined,
      undefined,
      false,
      false,
      undefined,
    ]);
    expect(lines.at(-1)).toMatchObject({
      section: STEP.extras,
      label: 'Kyma Redis (Legacy)',
    });
  });

  test('describes a peak with its capacity factor', () => {
    const peaks = recap({ ...base, peakFactor: 3 })[1].value;
    expect(peaks).toMatch(/ · up to 3× capacity/);
  });
});

describe('selections', () => {
  test('memory is labelled in MiB below one GiB, else GiB', () => {
    expect(memoryLabel(512)).toBe('512 MiB');
    expect(memoryLabel(2048)).toBe('2 GiB');
  });

  test('the listed memory is rounded up and kept within the limits', () => {
    expect(wholeGib(base)).toBe(Math.max(GUIDED_LIMITS.memoryGib.min, 3));
    const huge = {
      ...base,
      apps: [{ name: 'x', instances: 10000, memoryMb: 8192 }],
    };
    expect(wholeGib(huge)).toBe(GUIDED_LIMITS.memoryGib.max);
  });

  test('switching to the total carries the listed memory over', () => {
    expect(sizingChange(base, 'total')).toEqual({
      sizing: 'total',
      memoryGib: wholeGib(base),
    });
    expect(sizingChange(base, 'apps')).toBeNull();
    expect(sizingChange(base, undefined)).toBeNull();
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

  test('"other" data opens a custom size only once', () => {
    expect(dataChange(false, 'other')).toEqual({ dataGib: 1000 });
    expect(dataChange(true, 'other')).toBeNull();
    expect(dataChange(false, '250')).toEqual({ dataGib: 250 });
    expect(dataChange(false, undefined)).toBeNull();
  });

  test('only known modules are accepted', () => {
    expect(modulesChange('minimal')).toEqual({ modules: 'minimal' });
    expect(modulesChange('default')).toEqual({ modules: 'default' });
    expect(modulesChange('other')).toBeNull();
    expect(modulesChange(undefined)).toBeNull();
  });
});

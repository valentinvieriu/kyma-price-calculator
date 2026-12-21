import { describe, expect, test } from 'vite-plus/test';
import config from '../../config.json';
import { PROVISIONING_PLANS } from './provisioningPlans';
import {
  machineValue,
  MAX_MEMORY_PER_VCPU,
  vmSizeOptions,
} from './vmSizeOptions';

const aws = { plan: 'aws', region: 'eu-central-1' } as const;

describe('machine choices', () => {
  test('the base pool retains the full General Purpose range and per-node rates', () => {
    const options = vmSizeOptions(true, aws);
    const [general] = config.nodeConfig.MachineTypes;
    expect(options.map((option) => option.machine.VMSize)).toEqual(
      general.VMSizeOptions,
    );
    expect(
      options.every(({ machine }) => machine.machineType === general),
    ).toBe(true);
    expect(options[0]).toMatchObject({
      label: '2 vCPU · 8 GiB RAM · General Purpose',
      disk: '80 GiB disk',
      rate: '0,36 CU/h',
      memoryPerCpu: 4,
      hardware: { name: 'mi.large', series: 'AWS M7i' },
    });
    expect(options.at(-1)?.size).toBe('64 vCPU · 256 GiB RAM');
  });

  test('additional pools compare all pairs in CPU then RAM order on one scale', () => {
    const options = vmSizeOptions(false, aws);
    const distinct = new Set(options.map(({ value }) => value));
    expect(distinct.size).toBe(
      config.nodeConfig.MachineTypes.flatMap((t) => t.VMSizeOptions).length,
    );
    expect(MAX_MEMORY_PER_VCPU).toBe(8);
    for (const [index, option] of options.entries()) {
      expect(option.value).toBe(machineValue(option.machine));
      if (index === 0) continue;
      const prev = options[index - 1].machine.VMSize;
      const next = option.machine.VMSize;
      expect(
        next.vcpus > prev.vcpus ||
          (next.vcpus === prev.vcpus && next.memoryGib > prev.memoryGib),
      ).toBe(true);
    }
    const eight = options.filter(({ machine }) => machine.VMSize.vcpus === 8);
    expect(
      eight.map(({ memoryPerCpu, rate, disk, hardware }) => [
        memoryPerCpu,
        rate,
        disk,
        hardware?.series,
        hardware?.processor,
      ]),
    ).toEqual([
      [2, '0,96 CU/h', '80 GiB disk', 'AWS C7i', '4th Gen Intel Xeon'],
      [4, '0,96 CU/h', '80 GiB disk', 'AWS M7i', '4th Gen Intel Xeon'],
      [8, '0,96 CU/h', '94 GiB disk', 'AWS R8i', 'Intel Xeon 6'],
    ]);
  });

  test('no provider is assumed and supported sizes keep their rates when a provider is chosen', () => {
    const all = vmSizeOptions(false, null);
    expect(all.every(({ hardware }) => !hardware)).toBe(true);
    expect(all).toHaveLength(21);
    const google = vmSizeOptions(false, {
      plan: 'gcp',
      region: 'europe-west3',
    });
    expect(google).toHaveLength(12);
    for (const { value, rate } of google) {
      expect(all.find((option) => option.value === value)?.rate).toEqual(rate);
    }
    expect(
      google.slice(0, 2).map(({ hardware }) => hardware?.processor),
    ).toEqual(['AMD EPYC Milan', 'Intel Xeon']);
    expect(
      vmSizeOptions(false, { plan: 'azure', region: 'westeurope' })
        .slice(0, 2)
        .map(({ hardware }) => hardware?.series),
    ).toEqual(['Azure Fsv2', 'Azure Dsv5']);
  });

  test('a region change preserves only the current incompatible choice until replaced', () => {
    const canada = { ...aws, region: 'ca-central-1' };
    const current = vmSizeOptions(false, aws)[2];
    expect(current.hardware?.series).toBe('AWS R8i');
    const available = vmSizeOptions(false, canada);
    expect(available).toHaveLength(14);
    expect(available.every(({ hardware }) => hardware)).toBe(true);
    const withCurrent = vmSizeOptions(false, canada, current.value);
    expect(withCurrent.filter(({ hardware }) => !hardware)).toEqual([
      { ...current, hardware: undefined },
    ]);
    expect(vmSizeOptions(false, canada, available[0].value)).toEqual(available);
    expect(vmSizeOptions(true, canada, current.value)).toHaveLength(7);
  });

  test('six General Purpose sizes match across every listed plan and region', () => {
    const catalogs = PROVISIONING_PLANS.flatMap(({ value: plan, regions }) =>
      regions.map((region) => vmSizeOptions(false, { plan, region })),
    );
    const universal = vmSizeOptions(false, null).filter(({ value }) =>
      catalogs.every((options) =>
        options.some((option) => option.value === value),
      ),
    );
    expect(universal.map(({ machine }) => machine.VMSize.vcpus)).toEqual([
      2, 4, 8, 16, 32, 64,
    ]);
    expect(
      universal.every(
        ({ machine }) => machine.machineType.value === 'General Purpose',
      ),
    ).toBe(true);
    for (const options of catalogs) {
      expect(
        options.every(
          ({ hardware }) =>
            hardware?.architecture === 'x86-64' &&
            hardware.source.startsWith('https://'),
        ),
      ).toBe(true);
    }
  });

  test('distinguishes Kyma aliases, possible processors and unpublished models', () => {
    const [azure] = vmSizeOptions(true, {
      plan: 'azure',
      region: 'westeurope',
    });
    expect(azure.hardware).toMatchObject({
      name: 'Standard_D2s',
      resolvedName: 'Standard_D2s_v5',
      processor: 'Intel Xeon Platinum',
      models: expect.arrayContaining([
        '8370C (Ice Lake)',
        '8573C (Emerald Rapids)',
      ]),
    });
    const [alibaba] = vmSizeOptions(true, {
      plan: 'alicloud',
      region: 'cn-shanghai',
    });
    expect(alibaba.hardware).toMatchObject({
      name: 'ecs.g9i.large',
      models: ['Granite Rapids'],
    });
    const [sap] = vmSizeOptions(true, {
      plan: 'sap-converged-cloud',
      region: 'eu-de-1',
    });
    expect(sap.hardware?.name).toBe('g_c2_m8');
    expect(sap.hardware?.processor).toBeUndefined();
  });
});

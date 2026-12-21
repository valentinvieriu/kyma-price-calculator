import { describe, expect, test } from 'vite-plus/test';
import kymaExample from '../../../docs/kyma.json';
import { nodeResources } from '../../calculatorFunctions/resources/calculateResources';
import { createMachineSetup } from './machineSetupState';
import { provisionParameters, workerParameters } from './poolParameters';
import { withMachineType, withVMSize } from './poolTransitions';

const target = {
  name: 'kyma-cluster',
  plan: 'aws',
  region: 'eu-central-1',
} as const;
const base = createMachineSetup('base', 3, 20);
const compute = withMachineType(
  { ...createMachineSetup('private-id', 1, 6), haZones: false },
  'Compute Optimized',
);
const memory = withMachineType(
  { ...createMachineSetup('other', 3), haZones: true },
  'Memory Intensive',
);

describe('Kyma creation parameters', () => {
  test('matches the cockpit example including the default OIDC list at the cluster root', () => {
    expect(provisionParameters([{ ...base, loadPercent: 30 }], target)).toEqual(
      {
        ok: true,
        parameters: kymaExample,
      },
    );
  });

  test('copies requested disk, exact bounds, ordered pool names and per-pool availability', () => {
    const extra = { ...compute, additionalVolumeGib: 100 };
    const result = provisionParameters(
      [{ ...base, additionalVolumeGib: 33 }, extra, memory],
      { ...target, modules: 'minimal' },
    );
    expect(result).toEqual({
      ok: true,
      parameters: {
        name: 'kyma-cluster',
        region: 'eu-central-1',
        machineType: 'mi.large',
        autoScalerMin: 3,
        autoScalerMax: 20,
        additionalVolumeSizeGi: 33,
        additionalWorkerNodePools: [
          {
            name: 'worker-1',
            haZones: false,
            machineType: 'c7i.large',
            autoScalerMin: 1,
            autoScalerMax: 6,
            additionalVolumeSizeGi: 100,
          },
          {
            name: 'worker-2',
            haZones: true,
            machineType: 'ri.large',
            autoScalerMin: 3,
            autoScalerMax: 3,
          },
        ],
        modules: { list: [{ name: 'btp-operator' }] },
        oidc: kymaExample.oidc,
      },
    });
    if (!result.ok) throw new Error(result.error);
    expect(workerParameters(extra, 1, target)).toEqual({
      ok: true,
      parameters: result.parameters.additionalWorkerNodePools![0],
    });
  });

  test.each([
    ['aws', 'eu-west-2', 'mi.2xlarge', 'c7i.4xlarge'],
    ['azure', 'eastus', 'Standard_D8s', 'Standard_F16s_v2'],
    ['gcp', 'us-central1', 'n2-standard-8', 'c2d-highcpu-16'],
  ] as const)(
    'maps both pool families on %s',
    (plan, region, general, optimized) => {
      expect(
        provisionParameters(
          [
            withVMSize(base, '8 CPU - 32GiB RAM'),
            withVMSize(compute, '16 CPU - 32GiB RAM'),
          ],
          { ...target, plan, region },
        ),
      ).toMatchObject({
        ok: true,
        parameters: {
          machineType: general,
          additionalWorkerNodePools: [{ machineType: optimized }],
        },
      });
    },
  );

  test('uses the general purpose catalog on Alibaba Cloud and SAP Cloud Infrastructure', () => {
    expect(
      provisionParameters([base], {
        ...target,
        plan: 'alicloud',
        region: 'cn-shanghai',
      }),
    ).toMatchObject({ ok: true, parameters: { machineType: 'ecs.g9i.large' } });
    expect(
      provisionParameters([base], {
        ...target,
        plan: 'sap-converged-cloud',
        region: 'eu-de-1',
      }),
    ).toMatchObject({ ok: true, parameters: { machineType: 'g_c2_m8' } });
  });

  test('Milan compute pools stay single-zone even at three nodes', () => {
    const milan = { ...target, region: 'eu-south-1' };
    expect(
      workerParameters({ ...compute, minAutoscaler: 3 }, 1, milan),
    ).toMatchObject({ parameters: { haZones: false } });
    expect(
      workerParameters({ ...base, haZones: true }, 2, milan),
    ).toMatchObject({
      parameters: { haZones: true },
    });
    const ha = { ...compute, minAutoscaler: 3, haZones: true };
    for (const result of [
      workerParameters(ha, 1, milan),
      provisionParameters([base, ha], milan),
    ]) {
      expect(result).toMatchObject({
        ok: false,
        error: expect.stringMatching(
          /Additional Pool 1.*Three zones.*eu-south-1/,
        ),
      });
    }
    expect(workerParameters(ha, 1, target)).toMatchObject({
      parameters: { haZones: true },
    });
  });

  test('placement is explicit, including a one-zone pool with many nodes or zero at minimum', () => {
    for (const minAutoscaler of [0, 3, 5]) {
      const pool = { ...compute, minAutoscaler };
      expect(workerParameters(pool, 1, target)).toMatchObject({
        parameters: { haZones: false, autoScalerMin: minAutoscaler },
      });
    }
    for (const invalid of [
      { ...compute, haZones: true },
      { ...compute, minAutoscaler: 0, maxAutoscaler: 0 },
      { ...compute, haZones: undefined },
    ])
      expect(workerParameters(invalid, 1, target).ok).toBe(false);
  });

  // SAP's machine tables give different default disks at the same vCPU count.
  // The broker applies that default when it creates the pool.
  test.each([
    ['mi.4xlarge', base, '16 CPU - 64GiB RAM', 94],
    ['c7i.4xlarge', compute, '16 CPU - 32GiB RAM', 94],
    ['ri.4xlarge', memory, '16 CPU - 128GiB RAM', 158],
  ] as const)(
    'counts the included disk for %s and exports only the extra disk',
    (machineType, pool, size, includedDiskGib) => {
      const machine = withVMSize(
        { haZones: false, ...pool, additionalVolumeGib: 48 },
        size,
      );
      expect(nodeResources(machine)).toMatchObject({
        includedDiskGib,
        diskGib: includedDiskGib + 48,
      });
      expect(workerParameters(machine, 1, target)).toMatchObject({
        ok: true,
        parameters: { machineType, additionalVolumeSizeGi: 48 },
      });
    },
  );

  test('a plan or region without a matching shape never falls back to another VM', () => {
    const gcp = { ...target, plan: 'gcp', region: 'us-west1' } as const;
    for (const result of [
      provisionParameters([compute], target),
      provisionParameters([base, memory], {
        ...target,
        region: 'ca-central-1',
      }),
      provisionParameters([base, memory], gcp),
      provisionParameters([base, compute], { ...gcp, region: 'me-west1' }),
      provisionParameters(
        [base, withVMSize(compute, '48 CPU - 96GiB RAM')],
        gcp,
      ),
      provisionParameters([base], { ...gcp, region: 'eu-central-1' }),
      provisionParameters([{ ...base, VMSize: compute.VMSize }], target),
    ]) {
      expect(result).toEqual({ ok: false, error: expect.any(String) });
    }
  });

  test.each(['', 'spaces here', 'cluster_1', 'a'.repeat(65)])(
    'refuses invalid cluster name %j',
    (name) => {
      expect(provisionParameters([base], { ...target, name })).toMatchObject({
        ok: false,
        error: expect.stringContaining('cluster name'),
      });
    },
  );

  test('refuses unsupported disk requests and identifies the affected pool', () => {
    for (const additionalVolumeGib of [-1, 0.1, 101, 128]) {
      expect(
        provisionParameters(
          [base, { ...compute, additionalVolumeGib }],
          target,
        ),
      ).toMatchObject({
        ok: false,
        error: expect.stringMatching(/Additional Pool 1.*100 GiB/),
      });
    }
    const disk = { ...base, additionalVolumeGib: 1 };
    for (const [plan, region] of [
      ['azure', 'chinanorth3'],
      ['alicloud', 'cn-shanghai'],
    ] as const) {
      expect(
        provisionParameters([disk], { ...target, plan, region }),
      ).toMatchObject({
        ok: false,
        error: expect.stringContaining('Base Pool'),
      });
    }
  });

  test('rejects invalid counts and an impossible cluster minimum', () => {
    for (const machines of [
      [],
      [createMachineSetup('small', 2)],
      [{ ...base, maxAutoscaler: 2 }],
      [{ ...base, maxAutoscaler: 301 }],
      [{ ...base, minAutoscaler: NaN }],
      [base, { ...compute, minAutoscaler: 1.5 }],
      [base, createMachineSetup('big', 298)],
    ]) {
      expect(provisionParameters(machines, target).ok).toBe(false);
    }
  });
});

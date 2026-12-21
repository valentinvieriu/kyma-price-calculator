import { describe, expect, test } from 'vite-plus/test';
import { EMPTY_STORAGE } from '../storage/storageItems';
import { availability } from './cloudAvailability';
import { areaOf, cloudAreas } from './cloudRegions';
import { createMachineSetup } from './machineSetupState';
import { withMachineType, withVMSize } from './poolTransitions';
import { PROVISIONING_PLANS } from './provisioningPlans';

const aws = { plan: 'aws', region: 'eu-central-1' } as const;
const azure = { plan: 'azure', region: 'germanywestcentral' } as const;
const base = createMachineSetup('base', 3, 20);
const compute = withVMSize(
  withMachineType(createMachineSetup('additional', 1, 6), 'Compute Optimized'),
  '8 CPU - 16GiB RAM',
);

describe('Cloud & Region', () => {
  test('each region can be chosen once and resolves to its own plan', () => {
    const mapped = cloudAreas.flatMap((area) => area.regions);
    expect(new Set(mapped.map((item) => item.region)).size).toBe(mapped.length);
    const expected = PROVISIONING_PLANS.flatMap(({ value, regions }) =>
      regions.map((region) => [region, value] as const),
    );
    expect(new Map(mapped.map(({ plan, region }) => [region, plan]))).toEqual(
      new Map(expected),
    );
    expect(areaOf(aws.region)).toBe(areaOf(azure.region));
  });

  test('a service match still explains a regional machine conflict', () => {
    const pools = [base, compute];
    const gcp = { plan: 'gcp', region: 'me-west1' } as const;
    expect(availability(aws, 'estimate', pools, EMPTY_STORAGE).matches).toBe(
      true,
    );
    expect(availability(gcp, 'estimate', pools, EMPTY_STORAGE).matches).toBe(
      false,
    );
    expect(availability(gcp, 'nfs', pools, EMPTY_STORAGE)).toMatchObject({
      matches: true,
      text: 'NFS via Cloud Manager · Additional Pool 1 has no matching machine',
    });
  });

  test('only requested storage and extra disk affect the estimate filter', () => {
    const share = { id: 'share', gib: 100 };
    expect(availability(azure, 'estimate', [base], EMPTY_STORAGE).matches).toBe(
      true,
    );
    expect(
      availability(azure, 'estimate', [base], { nfs: [share], snapshot: [] })
        .matches,
    ).toBe(false);
    expect(availability(azure, 'snapshot', [base], EMPTY_STORAGE).matches).toBe(
      true,
    );
    expect(
      availability(
        { ...azure, region: 'chinanorth3' },
        'estimate',
        [{ ...base, additionalVolumeGib: 32 }],
        EMPTY_STORAGE,
      ).text,
    ).toContain('Base Pool needs extra disk');
  });

  test('WAF is a planned rollout without live coverage', () => {
    expect(availability(aws, 'waf', [base], EMPTY_STORAGE)).toMatchObject({
      planned: true,
      matches: false,
    });
    expect(availability(azure, 'waf', [base], EMPTY_STORAGE)).toMatchObject({
      planned: false,
      matches: false,
    });
  });

  test('three zones are an explicit requirement for the selected machine', () => {
    const milan = { ...aws, region: 'eu-south-1' };
    const worker = { ...compute, minAutoscaler: 3, haZones: true };
    const check = (target: typeof milan, haZones: boolean) =>
      availability(
        target,
        'estimate',
        [base, { ...worker, haZones }],
        EMPTY_STORAGE,
      );
    expect(check(milan, true)).toMatchObject({
      matches: false,
      text: 'Additional Pool 1 needs three zones',
    });
    expect(check(milan, false).matches).toBe(true);
    expect(check(aws, true).matches).toBe(true);
  });

  test('SAP Cloud Infrastructure flags unconfirmed three-zone requests', () => {
    const target = { plan: 'sap-converged-cloud', region: 'eu-de-1' } as const;
    const check = (haZones: boolean) =>
      availability(
        target,
        'estimate',
        [base, { ...base, id: 'worker', haZones }],
        EMPTY_STORAGE,
      );
    expect(check(false).matches).toBe(true);
    expect(check(true)).toMatchObject({
      matches: false,
      text: 'Additional Pool 1 three-zone support unconfirmed',
    });
  });
});

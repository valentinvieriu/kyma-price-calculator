import { describe, expect, test } from 'vite-plus/test';
import { createMachineSetup } from './machineSetupState';
import { poolParameterText } from './poolParameters';

describe('pool parameters', () => {
  test('writes one pool under the provisioning parameter names', () => {
    const machine = {
      ...createMachineSetup('a', 2),
      autoscaling: true,
      maxAutoscaler: 6,
    };
    expect(poolParameterText('Additional Pool 1', machine)).toBe(
      [
        '# Additional Pool 1',
        `machineType: ${machine.machineType.value}`,
        `vmSize: ${machine.VMSize.value}`,
        'autoScalerMin: 2',
        'autoScalerMax: 6',
      ].join('\n'),
    );
  });
});

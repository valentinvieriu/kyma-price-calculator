import { describe, expect, test } from 'vite-plus/test';
import config from '../../config.json';
import { vmSizeOptions } from './vmSizeOptions';

describe('vmSizeOptions', () => {
  test('lists every VM size with its disk and hourly rate', () => {
    const [general] = config.nodeConfig.MachineTypes;
    const options = vmSizeOptions(general);
    expect(options).toHaveLength(general.VMSizeOptions.length);
    expect(options[0]).toEqual({
      value: '2 CPU - 8GiB RAM',
      label: '2 vCPU · 8 GiB RAM',
      additionalText: '80 GiB disk · 0,36 CU/h',
    });
  });
});

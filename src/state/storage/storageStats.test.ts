import { describe, expect, test } from 'vite-plus/test';
import { storageStats } from './storageStats';

const none = { gib: 0, cu: 0 };

describe('storageStats', () => {
  test('splits the storage cost into shares of each kind', () => {
    const stats = storageStats({
      persistent: { gib: 100, cu: 30 },
      nfs: { gib: 100, cu: 60, items: 2 },
      snapshot: { gib: 50, cu: 10 },
      nodeDisk: none,
    });
    expect(
      stats.map(({ label, value, unit, detail, share }) => ({
        label,
        value,
        unit,
        detail,
        share,
      })),
    ).toEqual([
      {
        label: 'Persistent Volumes',
        value: '100',
        unit: 'GiB',
        detail: '30 EUR',
        share: 0.3,
      },
      {
        label: 'Shared File Storage (NFS)',
        value: '100',
        unit: 'GiB',
        detail: '2 shares · 60 EUR',
        share: 0.6,
      },
      {
        label: 'Volume Snapshots',
        value: '50',
        unit: 'GiB',
        detail: '10 EUR',
        share: 0.1,
      },
      {
        label: 'Extra Node Disks',
        value: '0',
        unit: 'GiB',
        detail: 'set in each pool',
        share: 0,
      },
    ]);
  });

  test('explains free and unused kinds instead of showing a zero cost', () => {
    const [persistent, nfs] = storageStats({
      persistent: { gib: 0, cu: 0 },
      nfs: none,
      snapshot: none,
      nodeDisk: none,
    });
    expect(persistent.value).toBe('0');
    expect(persistent.detail).toBe('+ 32 GiB free');
    expect(nfs.detail).toBe('none');
    expect(persistent.share).toBe(0);
  });

  test('converts the cost at the price per CU', () => {
    const [persistent] = storageStats(
      {
        persistent: { gib: 64, cu: 28.8 },
        nfs: none,
        snapshot: none,
        nodeDisk: none,
      },
      'full',
      0.5,
    );
    expect(persistent.detail).toBe('14,40 EUR');
  });

  test('rounds the estimated extra node disk like other averages', () => {
    const disk = storageStats({
      persistent: none,
      nfs: none,
      snapshot: none,
      nodeDisk: { gib: 405.6, cu: 1 },
    })[3];
    expect(disk.value).toBe('406');
  });
});

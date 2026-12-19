import { expect, test } from 'vite-plus/test';
import { examplePlacement } from './volumePlacement';

test.each([
  [0, []],
  [2, [[1], [2]]],
  [3, [[1], [2], [3]]],
  [4, [[1, 4], [2], [3]]],
  [
    6,
    [
      [1, 4],
      [2, 5],
      [3, 6],
    ],
  ],
] as const)(
  'spreads %i volumes across three nodes in order',
  (count, expected) => {
    const [pool] = examplePlacement(
      [{ minAutoscaler: 3 }],
      Array(count).fill(32),
    );
    expect(pool.map((node) => node.map((v) => v.number))).toEqual(expected);
  },
);

test('visits each pool in turn and keeps each volume size with its label', () => {
  const pools = [{ minAutoscaler: 3 }, { minAutoscaler: 1 }];
  const [base, extra] = examplePlacement(pools, [64, 32, 128, 64, 256]);
  expect(extra).toEqual([[{ number: 2, gib: 32 }]]);
  expect(base[0]).toEqual([
    { number: 1, gib: 64 },
    { number: 5, gib: 256 },
  ]);
  expect(
    base
      .slice(1)
      .flat()
      .map((v) => v.number),
  ).toEqual([3, 4]);
});

import { describe, expect, test } from 'vite-plus/test';
import { BASE_STEP, categoryShade, LIGHTEST_STEP } from './categoryColors';

describe('categoryShade', () => {
  test('the base step is the plain sequence colour', () => {
    expect(categoryShade('storage', BASE_STEP)).toBe(
      'var(--kpc-cost-storage-2)',
    );
  });

  test('lighter steps have higher numbers than the darkest shade', () => {
    expect(categoryShade('nodes', BASE_STEP + 1)).toBe(
      'var(--kpc-cost-nodes-3)',
    );
    expect(categoryShade('services', 0)).toBe('var(--kpc-cost-services-0)');
  });

  test('steps beyond the ladder stick to its ends', () => {
    expect(categoryShade('nodes', 99)).toBe(
      categoryShade('nodes', LIGHTEST_STEP),
    );
    expect(categoryShade('nodes', -3)).toBe(categoryShade('nodes', 0));
  });
});

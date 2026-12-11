import { describe, expect, test } from 'vite-plus/test';
import { BASE_STEP, categoryShade, LIGHTEST_STEP } from './categoryColors';

describe('categoryShade', () => {
  test('the base step is the plain sequence colour', () => {
    expect(categoryShade('storage', BASE_STEP)).toBe(
      'var(--sapChart_Sequence_2)',
    );
  });

  test('lighter steps use the Plus tokens, darker ones the Minus tokens', () => {
    expect(categoryShade('nodes', BASE_STEP + 1)).toBe(
      'var(--sapChart_Sequence_1_Plus1)',
    );
    expect(categoryShade('services', 0)).toBe(
      'var(--sapChart_Sequence_3_Minus2)',
    );
  });

  test('steps beyond the ladder stick to its ends', () => {
    expect(categoryShade('nodes', 99)).toBe(
      categoryShade('nodes', LIGHTEST_STEP),
    );
    expect(categoryShade('nodes', -3)).toBe(categoryShade('nodes', 0));
  });
});

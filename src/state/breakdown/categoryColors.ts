// Shared by the summary and the cost bar so each cost category keeps
// the same colour across the page.
export const CATEGORY_COLORS = {
  nodes: 'var(--sapChart_OrderedColor_1)',
  storage: 'var(--sapChart_OrderedColor_2)',
  services: 'var(--sapChart_OrderedColor_3)',
} as const;

export type CategoryKey = keyof typeof CATEGORY_COLORS;

// The chart palette's sequence behind each category colour: OrderedColor_n
// is Sequence_n at full strength.
const SEQUENCE: Record<CategoryKey, number> = {
  nodes: 1,
  storage: 2,
  services: 3,
};

// Darkest to lightest. The bands of one category take their colour from here
// so every shade is a palette token, not a calculated colour.
const SHADES = ['_Minus2', '_Minus1', '', '_Plus1', '_Plus2', '_Plus3'];

// The step of the plain category colour on that ladder.
export const BASE_STEP = 2;
export const LIGHTEST_STEP = SHADES.length - 1;

// The category's colour `step` rungs along its ladder, 0 darkest. Steps
// outside the ladder stick to its ends.
export function categoryShade(category: CategoryKey, step: number) {
  const rung = Math.min(Math.max(Math.round(step), 0), LIGHTEST_STEP);
  return `var(--sapChart_Sequence_${SEQUENCE[category]}${SHADES[rung]})`;
}

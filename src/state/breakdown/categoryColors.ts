// Shared by the summary and the cost bar so each cost category keeps
// the same colour across the page.
export const CATEGORY_COLORS = {
  nodes: 'var(--kpc-cost-nodes)',
  storage: 'var(--kpc-cost-storage)',
  services: 'var(--kpc-cost-services)',
} as const;

export type CategoryKey = keyof typeof CATEGORY_COLORS;

// The six shades in tokens.css run from Minus2 to Plus3.
export const BASE_STEP = 2;
export const LIGHTEST_STEP = 5;

// The category's colour `step` rungs along its ladder, 0 darkest. Steps
// outside the ladder stick to its ends.
export function categoryShade(category: CategoryKey, step: number) {
  const rung = Math.min(Math.max(Math.round(step), 0), LIGHTEST_STEP);
  return `var(--kpc-cost-${category}-${rung})`;
}

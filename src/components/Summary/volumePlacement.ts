import type { MachineSetup } from '../../state/nodes/machineSetupState';

export interface PlacedVolume {
  number: number;
  gib: number;
}

// Illustrative single-node mounts. Visit the first node in each pool, then
// the second and so on. Only reuse a node once every minimum node has a
// volume. The included cluster volume and scale-out nodes take no part.
export function examplePlacement(
  pools: Pick<MachineSetup, 'minAutoscaler'>[],
  sizes: number[],
): PlacedVolume[][][] {
  const placements = pools.map(({ minAutoscaler }) =>
    Array.from(
      { length: Math.min(minAutoscaler, sizes.length) },
      () => [] as PlacedVolume[],
    ),
  );
  const slots = placements
    .flatMap((pool) => pool.map((volumes, node) => ({ node, volumes })))
    .toSorted((a, b) => a.node - b.node);
  if (!slots.length) return placements;
  sizes.forEach((gib, i) => {
    slots[i % slots.length].volumes.push({ number: i + 1, gib });
  });
  return placements;
}

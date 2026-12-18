import { definePrimitive } from '@ui-sdk/core';
import { createParts } from '@ui-sdk/react/primitive';

// A named group around the visible KPI. Keep announcements in useAnnounceTotal
// since a second live region would speak every intermediate value.
const estimate = definePrimitive({
  name: 'estimate',
  options: { value: 'string' },
  state: ({ value }: { value: string }) => ({ value }),
  sync: ({ value }) => ({ value }),
  api: () => ({}),
  agent: { actions: [] },
  slots: (slot) => ({
    root: slot({ role: 'group' }),
  }),
});

export const { Root: EstimateOutput } = createParts(estimate, { root: 'div' });

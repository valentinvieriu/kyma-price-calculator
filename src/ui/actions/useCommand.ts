import type { ReactElement } from 'react';
import { definePrimitive } from '@ui-sdk/core';
import { usePart, usePrimitive } from '@ui-sdk/react/primitive';

interface Command {
  disabled: boolean;
  onPress: () => void;
}

const state = ({ disabled }: Command) => ({ disabled });

// UI5 handles focus and activation. Give the agent the same command without
// a second button or a synthetic click inside a shadow root.
const command = definePrimitive({
  name: 'button',
  options: { disabled: 'boolean', onPress: 'action' },
  state,
  sync: state,
  api: ({ options }) => ({
    activate() {
      const { disabled, onPress } = options();
      if (!disabled) return onPress();
    },
  }),
  slots: (slot) => ({ root: slot({}) }),
  agent: { actions: ['activate'] },
});

export default function useCommand(
  options: Command,
  label: string | undefined,
  render: ReactElement,
) {
  const handle = usePrimitive(command, options);
  return usePart(handle, 'root', {}, { 'aria-label': label, render }, 'div');
}

import {
  createChange,
  definePrimitive,
  type ChangeDetails,
  type ChangeSource,
} from '@ui-sdk/core';

interface Options {
  open: boolean;
  onOpenChange: (
    open: boolean,
    details: ChangeDetails<'trigger-press' | 'close-press'>,
  ) => void;
}

const state = ({ open }: Options) => ({ open });

// Keep UI5 in charge of the popup, focus, trigger and key bindings. An
// agent requests the same controlled state change as the UI5 event.
function openPrimitive(name: 'collapsible' | 'dialog') {
  return definePrimitive({
    name,
    options: { open: 'boolean', onOpenChange: 'callback' },
    controlled: ['open'],
    state,
    sync: state,
    api: (context) => {
      const change = createChange(context);
      return {
        setOpen: (open: boolean, source?: ChangeSource) =>
          change('open', open, {
            reason: name === 'dialog' ? 'close-press' : 'trigger-press',
            source,
          }),
      };
    },
    slots: (slot) => ({ root: slot({}) }),
    agent: { actions: ['setOpen'] },
  });
}

export const disclosure = openPrimitive('collapsible');
export const dialog = openPrimitive('dialog');

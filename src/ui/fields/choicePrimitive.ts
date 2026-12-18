import {
  createChange,
  definePrimitive,
  type ChangeDetails,
  type ChangeSource,
} from '@ui-sdk/core';

interface Options {
  value: string | null;
  items: { value: string; label: string }[];
  onValueChange: (value: string, details: ChangeDetails<'item-press'>) => void;
  onReselect?: (value: string) => void;
  disabled?: boolean;
  open?: boolean;
  onOpenChange?: (
    open: boolean,
    details: ChangeDetails<'trigger-press'>,
  ) => void;
}

const selection = ({ value, items, disabled, open }: Options) => ({
  value,
  items,
  disabled,
  open,
});

// UI5 owns focus, keys and options. The SDK binds only to the visible host.
function choicePrimitive(
  name: 'segmented-control' | 'radio' | 'select' | 'tabs' | 'listbox',
) {
  const popup = name === 'select';
  return definePrimitive({
    name,
    options: {
      value: 'string',
      items: 'list',
      onValueChange: 'callback',
      onReselect: 'action',
      disabled: 'boolean',
      open: 'boolean',
      onOpenChange: 'callback',
    },
    controlled: popup ? ['value', 'open'] : ['value'],
    state: selection,
    sync: selection,
    api: (context) => {
      const change = createChange(context);
      return {
        setValue: (value: string, source?: ChangeSource) => {
          // A repeated anchor activation jumps back to the section heading.
          // createChange skips callbacks when the value is already selected.
          const current = context.options();
          if (current.onReselect && value === current.value) {
            current.onReselect(value);
            return true;
          }
          return change('value', value, { reason: 'item-press', source });
        },
        setOpen: (open: boolean, source?: ChangeSource) =>
          change('open', open, { reason: 'trigger-press', source }),
      };
    },
    slots: (slot) => ({
      root:
        name === 'radio'
          ? slot({
              role: 'radiogroup',
              keys: { none: 'UI5 radio buttons handle arrow keys.' },
            })
          : slot({}),
    }),
    agent: {
      actions: popup ? ['setValue', 'setOpen'] : ['setValue'],
      closed: true,
    },
  });
}

export const segmentedChoice = choicePrimitive('segmented-control');
export const listChoice = choicePrimitive('listbox');
export const radioChoice = choicePrimitive('radio');
export const selectChoice = choicePrimitive('select');
export const tabChoice = choicePrimitive('tabs');

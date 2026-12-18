import { sourceOf } from '@ui-sdk/core';
import { usePart, usePrimitive } from '@ui-sdk/react/primitive';
import { List } from '@ui5/webcomponents-react/List';
import { ListItemStandard } from '@ui5/webcomponents-react/ListItemStandard';
import { listChoice } from './choicePrimitive';
import './fields.css';

interface Props<T extends string> {
  accessibleName: string;
  options: readonly {
    value: T;
    label: string;
    description?: string;
    icon: string;
  }[];
  value: T | null;
  navigates: boolean;
  onChange: (choice: T) => void;
}

export default function ListChoice<T extends string>({
  accessibleName,
  options,
  value,
  navigates,
  onChange,
}: Props<T>) {
  const handle = usePrimitive(listChoice, {
    value,
    items: options.map((item) => ({ value: item.value, label: item.label })),
    onValueChange(next, details) {
      const option = options.find((item) => item.value === next);
      if (!option) return details.cancel();
      onChange(option.value);
    },
  });

  const list = (
    <List
      className="kpc-list-choice"
      accessibleName={accessibleName}
      accessibleRole="ListBox"
      separators="Inner"
      selectionMode="Single"
      onSelectionChange={({ detail }) => {
        const next = detail.targetItem.dataset.value;
        if (next !== undefined) handle.api.setValue(next, sourceOf());
      }}
    >
      {options.map((item) => (
        <ListItemStandard
          key={item.value}
          data-value={item.value}
          accessibleRole="Option"
          type={navigates ? 'Navigation' : 'Active'}
          icon={item.value === value ? 'accept' : item.icon}
          text={item.label}
          description={item.description}
          wrappingType="Normal"
          selected={item.value === value}
        />
      ))}
    </List>
  );

  return usePart(
    handle,
    'root',
    {},
    { 'aria-label': accessibleName, render: list },
    'div',
  );
}

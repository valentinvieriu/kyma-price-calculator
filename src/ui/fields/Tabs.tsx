import type { ReactNode } from 'react';
import { sourceOf } from '@ui-sdk/core';
import { usePart, usePrimitive } from '@ui-sdk/react/primitive';
import { Tab } from '@ui5/webcomponents-react/Tab';
import { TabContainer } from '@ui5/webcomponents-react/TabContainer';
import { tabChoice } from './choicePrimitive';

interface Props {
  accessibleName: string;
  options: { value: string; label: string }[];
  value: string;
  onChange: (value: string) => void;
  children?: ReactNode;
}

// Without a panel, the tabs jump to sections like UI5's ObjectPage anchors.
// Only mount the selected panel so hidden controls stay out of agent queries.
export default function Tabs({
  accessibleName,
  options,
  value,
  onChange,
  children,
}: Props) {
  const anchors = children === undefined;
  const handle = usePrimitive(tabChoice, {
    value,
    items: options,
    onReselect: anchors ? onChange : undefined,
    onValueChange(next, details) {
      if (!options.some((item) => item.value === next)) return details.cancel();
      onChange(next);
    },
  });

  const tabs = (
    <TabContainer
      collapsed={anchors}
      contentBackgroundDesign="Transparent"
      overflowMode="StartAndEnd"
      onTabSelect={({ detail }) => {
        const next = detail.tab.dataset.value;
        if (next !== undefined) handle.api.setValue(next, sourceOf());
      }}
    >
      {options.map((item) => (
        <Tab
          key={item.value}
          text={item.label}
          data-value={item.value}
          selected={item.value === value}
        >
          {item.value === value && children}
        </Tab>
      ))}
    </TabContainer>
  );

  return usePart(
    handle,
    'root',
    {},
    { 'aria-label': accessibleName, render: tabs },
    'div',
  );
}

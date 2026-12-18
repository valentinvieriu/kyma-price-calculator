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
}

// UI5's ObjectPage uses a collapsed TabContainer for anchors. The visible
// strip belongs to the container, so expose its choices as one agent control.
export default function AnchorTabs({
  accessibleName,
  options,
  value,
  onChange,
}: Props) {
  const handle = usePrimitive(tabChoice, {
    value,
    items: options,
    onReselect: onChange,
    onValueChange(next, details) {
      if (!options.some((item) => item.value === next)) return details.cancel();
      onChange(next);
    },
  });

  const tabs = (
    <TabContainer
      collapsed
      overflowMode="StartAndEnd"
      onTabSelect={({ detail }) => {
        const next = detail.tab.dataset.sectionId;
        if (next !== undefined) handle.api.setValue(next, sourceOf());
      }}
    >
      {options.map((item) => (
        <Tab
          key={item.value}
          text={item.label}
          data-section-id={item.value}
          selected={item.value === value}
        />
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

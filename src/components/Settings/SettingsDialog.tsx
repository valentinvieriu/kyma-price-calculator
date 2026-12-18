import { type ReactNode, useState } from 'react';
import { Title } from '@ui5/webcomponents-react/Title';
import ListChoice from '../../ui/fields/ListChoice';
import Select from '../../ui/fields/Select';
import Dialog from '../../ui/overlays/Dialog';
import useMediaQuery from '../common/useMediaQuery';
import DisplaySettings from './DisplaySettings';
import './SettingsDialog.css';

interface SettingsSection {
  value: string;
  label: string;
  description: string;
  icon: string;
  content: ReactNode;
}

type Sections = readonly [SettingsSection, ...SettingsSection[]];

// Each section owns its values and how they persist. The dialog owns only
// navigation, which resets when it closes.
const sections: Sections = [
  {
    value: 'display',
    label: 'Display',
    description: 'Estimate precision',
    icon: 'display',
    content: <DisplaySettings />,
  },
];

function SettingsContent({ items }: { items: Sections }) {
  const [selected, setSelected] = useState(items[0].value);
  const active = items.find(({ value }) => value === selected) ?? items[0];
  const phone = useMediaQuery('(max-width: 600px)');
  const multiple = items.length > 1;
  const navigation = {
    accessibleName: 'Settings section',
    options: items.map(({ value, label, icon, description }) => ({
      value,
      label,
      icon,
      description,
    })),
    value: active.value,
    onChange: setSelected,
  };
  return (
    <div className="settings-content">
      {multiple &&
        (phone ? (
          <Select className="settings-section-picker" {...navigation} />
        ) : (
          <ListChoice {...navigation} navigates={false} />
        ))}
      <section
        key={active.value}
        className="kpc-stack"
        aria-label={active.label}
      >
        {(!multiple || !phone) && (
          <Title level="H2" size="H5">
            {active.label}
          </Title>
        )}
        {active.content}
      </section>
    </div>
  );
}

export default function SettingsDialog({
  open,
  onClose,
  items = sections,
}: {
  open: boolean;
  onClose: () => void;
  items?: Sections;
}) {
  return (
    <Dialog
      headerText="Settings"
      initialFocus="settings-close"
      className={items.length > 1 ? 'settings-dialog--multiple' : undefined}
      open={open}
      onClose={onClose}
    >
      <SettingsContent items={items} />
    </Dialog>
  );
}

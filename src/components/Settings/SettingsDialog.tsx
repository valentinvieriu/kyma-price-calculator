import { createContext, type ReactNode, useContext, useState } from 'react';
import { useAtomValue } from 'jotai';
import { Title } from '@ui5/webcomponents-react/Title';
import { modeAtom } from '../../state/modeState';
import ListChoice from '../../ui/fields/ListChoice';
import Select from '../../ui/fields/Select';
import Dialog from '../../ui/overlays/Dialog';
import useMediaQuery from '../common/useMediaQuery';
import DisplaySettings from './DisplaySettings';
import PricingSettings from './PricingSettings';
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
const displayOnly: Sections = [
  {
    value: 'display',
    label: 'Display',
    description: 'Estimate precision',
    icon: 'display',
    content: <DisplaySettings />,
  },
];

const sections: Sections = [
  ...displayOnly,
  {
    value: 'pricing',
    label: 'Pricing',
    description: 'Hours and price per CU',
    icon: 'money-bills',
    content: <PricingSettings />,
  },
];

type SettingsPage = 'display' | 'pricing';
const OpenSettings = createContext<((page: SettingsPage) => void) | null>(null);

export function useOpenSettings() {
  const open = useContext(OpenSettings);
  if (!open) throw new Error('SettingsProvider is missing');
  return open;
}

// The shell and the estimate open the same dialog from different places.
export function SettingsProvider({ children }: { children: ReactNode }) {
  const [page, setPage] = useState<SettingsPage | null>(null);
  const mode = useAtomValue(modeAtom);
  const editable = mode === 'simple' || mode === 'advanced';
  return (
    <OpenSettings value={setPage}>
      {children}
      <SettingsDialog
        open={page !== null}
        initialSection={page ?? undefined}
        items={editable ? sections : displayOnly}
        onClose={() => setPage(null)}
      />
    </OpenSettings>
  );
}

function SettingsContent({
  items,
  initialSection,
}: {
  items: Sections;
  initialSection?: string;
}) {
  const [selected, setSelected] = useState(initialSection ?? items[0].value);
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
  initialSection,
  items = sections,
}: {
  open: boolean;
  onClose: () => void;
  initialSection?: string;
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
      <SettingsContent items={items} initialSection={initialSection} />
    </Dialog>
  );
}

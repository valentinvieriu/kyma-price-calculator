import { useAtomValue, useSetAtom } from 'jotai';
import { Option } from '@ui5/webcomponents-react/Option';
import { Select } from '@ui5/webcomponents-react/Select';
import { startApplicationsAtom } from '../../modes/simple/guidedActions';
import { modeAtom } from '../../state/modeState';

const OPTIONS = [
  { value: 'simple', label: 'Define Applications' },
  { value: 'advanced', label: 'Define Cluster Configuration' },
] as const;

export default function NavbarContextSwitch() {
  const mode = useAtomValue(modeAtom);
  const setMode = useSetAtom(modeAtom);
  const startApplications = useSetAtom(startApplicationsAtom);

  if (mode !== 'simple' && mode !== 'advanced') return null;

  return (
    <Select
      slot="content"
      className="navbar-context-switch"
      accessibleName="Estimation mode"
      value={mode}
      onChange={(e) => {
        const next = e.detail.selectedOption.value;
        if (next === 'simple') startApplications();
        else if (next === 'advanced') setMode('advanced');
      }}
    >
      {OPTIONS.map((o) => (
        <Option key={o.value} value={o.value}>
          {o.label}
        </Option>
      ))}
    </Select>
  );
}

import { useAtomValue, useSetAtom } from 'jotai';
import { ShellBar } from '@ui5/webcomponents-react/ShellBar';
import { ShellBarBranding } from '@ui5/webcomponents-react/ShellBarBranding';
import { ShellBarSpacer } from '@ui5/webcomponents-react/ShellBarSpacer';
import Button from '../../ui/actions/Button';
import { useOpenSettings } from '../Settings/SettingsDialog';
import { modeAtom } from '../../state/modeState';
import './Navbar.css';

export default function Navbar() {
  const openSettings = useOpenSettings();
  const mode = useAtomValue(modeAtom);
  const setMode = useSetAtom(modeAtom);

  const handleLogoClick = () => {
    // Already on Home: a click refreshes to a clean start (Home has no hash).
    if (mode === 'home') {
      window.location.reload();
      return;
    }
    setMode('home');
  };

  return (
    <ShellBar
      branding={
        <ShellBarBranding
          accessibleName="Kyma Configurator Home"
          logo={<img alt="" src="./assets/sap-logo.png" />}
          href="#"
          onClick={handleLogoClick}
        >
          Kyma Configurator
        </ShellBarBranding>
      }
    >
      <ShellBarSpacer slot="content" />
      <Button
        slot="content"
        className="settings-button"
        design="Transparent"
        icon="action-settings"
        accessibleName="Settings"
        accessibilityAttributes={{ hasPopup: 'dialog' }}
        onClick={() => openSettings('display')}
      />
    </ShellBar>
  );
}

import { useState } from 'react';
import { useAtomValue, useSetAtom } from 'jotai';
import { ShellBar } from '@ui5/webcomponents-react/ShellBar';
import { ShellBarBranding } from '@ui5/webcomponents-react/ShellBarBranding';
import { ShellBarSpacer } from '@ui5/webcomponents-react/ShellBarSpacer';
import Button from '../../ui/actions/Button';
import Dialog from '../../ui/overlays/Dialog';
import { useOpenSettings } from '../Settings/SettingsDialog';
import { modeAtom } from '../../state/modeState';
import './Navbar.css';

export default function Navbar() {
  const openSettings = useOpenSettings();
  const mode = useAtomValue(modeAtom);
  const setMode = useSetAtom(modeAtom);
  const [warnOpen, setWarnOpen] = useState(false);

  const handleLogoClick = () => {
    if (mode === 'home') return;
    setWarnOpen(true);
  };

  return (
    <>
      <ShellBar
        branding={
          <ShellBarBranding
            accessibleName="Kyma Configurator Home"
            logo={<img alt="" src="./assets/sap-logo.png" />}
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

      <Dialog
        open={warnOpen}
        onClose={() => setWarnOpen(false)}
        headerText="Leave Configuration?"
        footer={
          <>
            <Button
              design="Emphasized"
              onClick={() => {
                setMode('home');
                setWarnOpen(false);
              }}
            >
              Go to Home
            </Button>
            <Button design="Transparent" onClick={() => setWarnOpen(false)}>
              Stay
            </Button>
          </>
        }
      >
        Your current configuration will be lost.
      </Dialog>
    </>
  );
}

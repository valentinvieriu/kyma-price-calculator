import { useState } from 'react';
import { useAtomValue } from 'jotai';
import { ShellBar } from '@ui5/webcomponents-react/ShellBar';
import { ShellBarBranding } from '@ui5/webcomponents-react/ShellBarBranding';
import { ShellBarSpacer } from '@ui5/webcomponents-react/ShellBarSpacer';
import { MODE_INFO } from '../../modes/modes';
import { modeAtom } from '../../state/modeState';
import Button from '../../ui/actions/Button';
import useMediaQuery from '../common/useMediaQuery';
import ModeSwitch from '../PageLayout/ModeSwitch';
import SettingsDialog from '../Settings/SettingsDialog';
import './Navbar.css';

// The built-in primaryTitle menu adds an h1 and hides its text on phones.
// Keep the home link and the current mode available at every width.
export default function Navbar() {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const mode = useAtomValue(modeAtom);
  const showSwitch = MODE_INFO[mode].switchable;
  // Collapse the name before ShellBar measures which actions still fit.
  const phone = useMediaQuery('(max-width: 600px)');

  return (
    <>
      <ShellBar
        branding={
          <ShellBarBranding
            // Phones show only the logo: it names the product and leads home.
            href="#"
            logo={<img alt="Kyma Cost Estimator" src="./kyma-logo.png" />}
          >
            {!phone && 'Kyma Cost Estimator'}
          </ShellBarBranding>
        }
      >
        {showSwitch && <ModeSwitch slot="content" />}
        <ShellBarSpacer slot="content" />
        <Button
          slot="content"
          className="settings-button"
          design="Transparent"
          icon="action-settings"
          accessibleName="Settings"
          accessibilityAttributes={{ hasPopup: 'dialog' }}
          onClick={() => setSettingsOpen(true)}
        />
      </ShellBar>
      <SettingsDialog
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
      />
    </>
  );
}

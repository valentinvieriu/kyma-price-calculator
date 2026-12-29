import { ShellBar } from '@ui5/webcomponents-react/ShellBar';
import { ShellBarBranding } from '@ui5/webcomponents-react/ShellBarBranding';
import { ShellBarSpacer } from '@ui5/webcomponents-react/ShellBarSpacer';
import Button from '../../ui/actions/Button';
import { useOpenSettings } from '../Settings/SettingsDialog';
import NavbarContextSwitch from './NavbarContextSwitch';
import './Navbar.css';

// The branding slot leaves the page's single heading to the current view.
// The SAP logo is the shell bar asset from the Kyma Dashboard; the branding's
// accessible name already says where it leads, so the image stays decorative.
export default function Navbar() {
  const openSettings = useOpenSettings();

  return (
    <ShellBar
      branding={
        <ShellBarBranding
          href="#"
          accessibleName="Kyma Cost Estimator Home"
          logo={<img alt="" src="./assets/sap-logo.png" />}
        >
          Kyma Cost Estimator
        </ShellBarBranding>
      }
    >
      <NavbarContextSwitch />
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

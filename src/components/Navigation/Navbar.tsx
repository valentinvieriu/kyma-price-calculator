import { useAtomValue } from 'jotai';
import {
  ShellBar,
  ShellBarBranding,
  ShellBarSpacer,
} from '@ui5/webcomponents-react';
import { MODE_INFO } from '../../modes/modes';
import { modeAtom } from '../../state/modeState';
import ModeSwitch from '../PageLayout/ModeSwitch';
import './Navbar.css';

// Branding keeps the h1 in the floorplan. The switch is the last content
// item so the shell hides it last when the available width shrinks.
export default function Navbar() {
  const mode = useAtomValue(modeAtom);
  const showSwitch = MODE_INFO[mode].switchable;

  return (
    <ShellBar
      branding={
        <ShellBarBranding
          // Phones show only the logo: it names the product and leads home.
          href="#"
          logo={<img alt="Kyma Cost Estimator" src="./kyma-logo.png" />}
        >
          Kyma Cost Estimator
        </ShellBarBranding>
      }
    >
      {showSwitch && <ShellBarSpacer slot="content" />}
      {showSwitch && <ModeSwitch slot="content" />}
    </ShellBar>
  );
}

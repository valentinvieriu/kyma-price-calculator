import { useAtomValue } from 'jotai';
import {
  ShellBar,
  ShellBarBranding,
  ShellBarSpacer,
} from '@ui5/webcomponents-react';
import { MODE_INFO } from '../../modes/modes';
import { modeAtom } from '../../state/modeState';
import useMediaQuery from '../common/useMediaQuery';
import ModeSwitch, { ModeSelect } from '../PageLayout/ModeSwitch';
import './Navbar.css';

// The product bar: the logo with the tool's name, one label as SAP's other
// tools have it (Kyma Dashboard, SAP AI Core Calculator), and, in the modes
// that allow it, the mode switch. Sharing is not here: the address bar carries the page's
// state, and the pages where a link is worth passing on offer Copy Link
// themselves (Guided's result, Advanced's Share menu, Explain). The switch is
// the last content item because the shell bar hides its last content item
// last when space runs out. The branding slot is used, since `primaryTitle`
// renders an h1 and each mode's page must have only its own.
export default function Navbar() {
  const mode = useAtomValue(modeAtom);
  // A segmented button does not fit beside the logo on a phone; Fiori uses a
  // select there.
  const phone = useMediaQuery('(max-width: 600px)');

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
      {showSwitch &&
        (phone ? <ModeSelect slot="content" /> : <ModeSwitch slot="content" />)}
    </ShellBar>
  );
}

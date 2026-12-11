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

// The product bar: branding, the tool's name and, in the modes that allow it,
// the mode switch. Sharing is not here: the address bar carries the page's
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
          Kyma runtime service on SAP platform
        </ShellBarBranding>
      }
    >
      {/* ShellBar's secondaryTitle is not rendered beside the branding slot,
            so the tool's name is a content item before the spacer. It hides
            first (data-hide-order 0, the switch is the last item and so
            the last to go) and is left out on phones. */}
      {!phone && (
        <span
          slot="content"
          className="shell-product-title"
          data-hide-order="0"
        >
          Cost Estimator
        </span>
      )}
      {showSwitch && <ShellBarSpacer slot="content" />}
      {showSwitch &&
        (phone ? <ModeSelect slot="content" /> : <ModeSwitch slot="content" />)}
    </ShellBar>
  );
}

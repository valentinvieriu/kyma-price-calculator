import { ShellBar, ShellBarBranding } from '@ui5/webcomponents-react';
import './Navbar.css';

// The branding slot, since `primaryTitle` renders an h1 and each mode's page
// title must be the only one.
export default function Navbar() {
  return (
    <ShellBar
      branding={
        <ShellBarBranding
          // Phones show only the logo: it names the product and leads home.
          href="#"
          logo={<img alt="Kyma price calculator" src="./kyma-logo.png" />}
        >
          Kyma runtime service on SAP platform
        </ShellBarBranding>
      }
    />
  );
}

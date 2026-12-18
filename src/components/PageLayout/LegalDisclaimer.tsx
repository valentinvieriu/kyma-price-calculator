import { Label } from '@ui5/webcomponents-react/Label';
import { Text } from '@ui5/webcomponents-react/Text';
import './LegalDisclaimer.css';

// SAP's other estimators (Discovery Center, Build Runtime) close the page with
// a small legal notice, not a dialog or a card: it is read once, at the end.
// Guided's result, Advanced and an estimate in Explain end with it; the export
// reuses the text.
export const LEGAL_DISCLAIMER =
  'The sizing and pricing information shown is an estimate only and does not constitute a quote or an offer by SAP. While every care is taken to ensure the information is correct, SAP takes no responsibility for its accuracy. Contact SAP if you need assistance or additional information on sizing.';

export default function LegalDisclaimer() {
  return (
    <footer className="legal-disclaimer">
      <Label>Legal Disclaimer</Label>
      <Text>{LEGAL_DISCLAIMER}</Text>
    </footer>
  );
}

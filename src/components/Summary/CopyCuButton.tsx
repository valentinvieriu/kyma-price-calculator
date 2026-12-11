import { useState } from 'react';
import { Button, Toast } from '@ui5/webcomponents-react';
import { copyText } from '../../utils/clipboard';
import { formatNumber, wholeCapacityUnits } from '../../utils/format';

// SAP's Discovery Center estimator takes whole Capacity Units per month only,
// so this copies the total rounded up, as plain digits ready to paste there.
export default function CopyCuButton({ cu }: { cu: number }) {
  const [toast, setToast] = useState<string | null>(null);

  const copy = async () => {
    const whole = wholeCapacityUnits(cu);
    const shown = formatNumber(whole, 0);
    setToast(
      (await copyText(String(whole)))
        ? `${shown} CU copied, rounded up for the SAP Discovery Center estimator`
        : `Could not copy. The whole number is ${shown} CU.`,
    );
  };

  return (
    <>
      <Button
        className="copy-cu"
        design="Transparent"
        icon="copy"
        tooltip="Copy Capacity Units"
        accessibleName="Copy Capacity Units"
        onClick={() => void copy()}
      />
      <Toast open={toast !== null} onClose={() => setToast(null)}>
        {toast}
      </Toast>
    </>
  );
}

import { useState } from 'react';
import Button from '../../ui/actions/Button';
import Toast from '../../ui/overlays/Toast';
import { copyText } from '../../utils/clipboard';
import { formatNumber, wholeCapacityUnits } from '../../utils/format';

// SAP's Discovery Center estimator takes whole Capacity Units per month only,
// so this copies the total rounded up, as plain digits ready to paste there.
export default function CopyCuButton({
  cu,
  labelled,
}: {
  cu: number;
  // In a dialog the button names itself; beside a figure the icon is enough.
  labelled?: boolean;
}) {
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
        data-agent-hidden
        className="copy-cu"
        design="Transparent"
        icon="copy"
        compact
        accessibleName={labelled ? undefined : 'Copy Capacity Units'}
        onClick={copy}
      >
        {labelled ? 'Copy Capacity Units' : undefined}
      </Button>
      <Toast message={toast} onClose={() => setToast(null)} />
    </>
  );
}

import { useState } from 'react';
import Button from '../../ui/actions/Button';
import Toast from '../../ui/overlays/Toast';
import { copyText } from '../../utils/clipboard';
import useMediaQuery from '../common/useMediaQuery';

// Copies the page's address, which carries its whole state. Offered where a
// page is something to pass on (a result, a statement), at the end of its
// heading line; the address bar does the same everywhere else.
export default function CopyLinkButton() {
  const [toast, setToast] = useState<string | null>(null);
  // Phones: the icon alone, so the heading keeps its room.
  const phone = useMediaQuery('(max-width: 600px)');

  const copyLink = async () => {
    setToast(
      (await copyText(window.location.href))
        ? 'Link copied'
        : 'Copy the link from the address bar to share this page',
    );
  };

  return (
    <>
      <Button
        data-agent-hidden
        className="copy-link"
        design="Transparent"
        icon="chain-link"
        accessibleName="Copy Link"
        onClick={copyLink}
      >
        {phone ? undefined : 'Copy Link'}
      </Button>
      <Toast message={toast} onClose={() => setToast(null)} />
    </>
  );
}

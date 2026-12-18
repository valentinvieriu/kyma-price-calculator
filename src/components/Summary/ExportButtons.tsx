import { useState } from 'react';
import { useSetAtom, useStore } from 'jotai';
import exportToFile, { EXPORT_FORMATS } from '../../export/exportToFile';
import { costReportAtom } from '../../state/costState';
import { modeAtom } from '../../state/modeState';
import { copyText } from '../../utils/clipboard';
import Button from '../../ui/actions/Button';
import Menu from '../../ui/overlays/Menu';
import Toast from '../../ui/overlays/Toast';

const FORMAT_TEXT = {
  CSV: 'CSV',
  XLSX: 'Excel (XLSX)',
};

interface Props {
  compact: boolean;
  onReset: () => void;
  resetDisabled: boolean;
}

export default function ExportButtons({
  compact,
  onReset,
  resetDisabled,
}: Props) {
  const store = useStore();
  const setMode = useSetAtom(modeAtom);
  const [toast, setToast] = useState<string | null>(null);
  const copy = async () => {
    setToast(
      (await copyText(window.location.href))
        ? 'Link copied'
        : 'Copy the link from the address bar to share this page',
    );
  };

  const items = [
    { label: 'Copy Link', icon: 'chain-link', onSelect: copy },
    ...EXPORT_FORMATS.map((format) => ({
      label: FORMAT_TEXT[format],
      onSelect: () => exportToFile(store.get(costReportAtom), format),
    })),
    // The prototype's only in-app route to Examples. urlSync pushes the
    // mode change so Back returns to this configuration.
    {
      label: 'Explain Examples',
      separatorBefore: true,
      onSelect: () => setMode('explain-examples'),
    },
  ];

  return (
    <div
      className="advanced-actions kpc-inline"
      role="group"
      aria-label="Page actions"
    >
      <Menu
        id="export-menu-button"
        label={compact ? 'More Actions' : 'Share'}
        icon={compact ? 'overflow' : 'action'}
        iconOnly={compact}
        manual
        items={
          compact
            ? [
                ...items,
                {
                  label: 'Reset',
                  icon: 'reset',
                  separatorBefore: true,
                  disabled: resetDisabled,
                  onSelect: onReset,
                },
              ]
            : items
        }
      />
      {!compact && (
        <Button
          data-agent-hidden
          icon="reset"
          design="Transparent"
          disabled={resetDisabled}
          onClick={onReset}
        >
          Reset
        </Button>
      )}
      <Toast message={toast} onClose={() => setToast(null)} />
    </div>
  );
}

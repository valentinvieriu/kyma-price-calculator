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
  onProvision?: () => void;
}

export default function ExportButtons({
  compact,
  onReset,
  resetDisabled,
  onProvision,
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

  const exportItems = [
    ...EXPORT_FORMATS.map((format) => ({
      label: FORMAT_TEXT[format],
      onSelect: () => exportToFile(store.get(costReportAtom), format),
    })),
    // The provisioning JSON is a handoff artifact, so it lives with the other
    // exports rather than in a panel of its own.
    ...(onProvision
      ? [
          {
            label: 'Cluster Setup',
            separatorBefore: true,
            onSelect: onProvision,
          },
        ]
      : []),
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
      {!compact && (
        <Button
          data-agent-hidden
          className="copy-link"
          design="Transparent"
          icon="chain-link"
          onClick={copy}
        >
          Copy Link
        </Button>
      )}
      <Menu
        id="export-menu-button"
        label={compact ? 'More Actions' : 'Export'}
        icon={compact ? 'overflow' : 'download'}
        iconOnly={compact}
        manual
        items={
          compact
            ? [
                { label: 'Copy Link', icon: 'chain-link', onSelect: copy },
                ...exportItems,
                {
                  label: 'Reset',
                  icon: 'reset',
                  separatorBefore: true,
                  disabled: resetDisabled,
                  onSelect: onReset,
                },
              ]
            : exportItems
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

import { useState } from 'react';
import { createPortal } from 'react-dom';
import { useSetAtom, useStore } from 'jotai';
import {
  Menu,
  MenuItem,
  MenuSeparator,
  Toast,
  ToolbarButton,
} from '@ui5/webcomponents-react';
import exportToFile, { EXPORT_FORMATS } from '../../export/exportToFile';
import { costReportAtom } from '../../state/costState';
import { historyPushAtom, modeAtom } from '../../state/modeState';
import { copyText } from '../../utils/clipboard';

const FORMATS = EXPORT_FORMATS;

// The items under Share name only the file.
const FORMAT_TEXT: Record<string, string> = {
  CSV: 'CSV',
  XLSX: 'Excel (XLSX)',
};

// One compact Share menu (the link, the files), in the navigation strip's toolbar so it stays reachable
// however long the page gets. The menu itself sits outside the toolbar, which only
// lays out its buttons.
export default function ExportButtons({
  overflowPriority,
}: {
  // Phones put Share in the toolbar's overflow menu.
  overflowPriority?: 'AlwaysOverflow';
}) {
  // Read on click rather than subscribing, so the button doesn't re-render on
  // every input change.
  const store = useStore();
  const setMode = useSetAtom(modeAtom);
  const pushHistory = useSetAtom(historyPushAtom);
  const [toast, setToast] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  // The toolbar renders the visible button inside itself, with the same id;
  // the menu hangs from that one, as the host has no height of its own.
  const [opener, setOpener] = useState<HTMLElement | undefined>();

  return (
    <>
      <ToolbarButton
        id="export-menu-button"
        icon="action"
        endIcon="slim-arrow-down"
        design="Transparent"
        text="Share"
        overflowPriority={overflowPriority}
        accessibleDescription="Opens a menu to copy the link or export a file"
        accessibilityAttributes={{ hasPopup: 'menu' }}
        onClick={() => {
          setOpener(
            document
              .querySelector('ui5-toolbar-button#export-menu-button')
              ?.shadowRoot?.querySelector<HTMLElement>('ui5-button') ??
              undefined,
          );
          setOpen(true);
        }}
      />
      {createPortal(
        <Menu
          open={open}
          opener={opener ?? 'export-menu-button'}
          onClose={() => setOpen(false)}
          onItemClick={(event) => {
            const { dataset } = event.detail.item;
            if (dataset.action === 'copy-link') {
              void copyText(window.location.href).then((copied) =>
                setToast(
                  copied
                    ? 'Link copied'
                    : 'Copy the link from the address bar to share this page',
                ),
              );
              return;
            }
            if (dataset.action === 'explain-examples') {
              // So Back returns to Advanced.
              pushHistory();
              setMode('explain-examples');
              return;
            }
            const format = FORMATS.find((option) => option === dataset.format);
            if (format) exportToFile(store.get(costReportAtom), format);
          }}
        >
          <MenuItem
            text="Copy Link"
            icon="chain-link"
            data-action="copy-link"
          />
          {FORMATS.map((format) => (
            <MenuItem
              key={format}
              text={FORMAT_TEXT[format]}
              data-format={format}
            />
          ))}
          <MenuSeparator />
          {/* Temporary prototype entry, shipped in production builds for now:
              remove it when the Explain prototype phase ends. It is the only
              way into this page from the app. */}
          <MenuItem text="Explain Examples" data-action="explain-examples" />
        </Menu>,
        document.body,
      )}
      {createPortal(
        <Toast open={toast !== null} onClose={() => setToast(null)}>
          {toast}
        </Toast>,
        document.body,
      )}
    </>
  );
}

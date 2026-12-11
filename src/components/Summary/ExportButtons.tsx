import { useState } from 'react';
import { createPortal } from 'react-dom';
import { useStore } from 'jotai';
import { Menu, MenuItem, ToolbarButton } from '@ui5/webcomponents-react';
import exportToFile, { ExportFormat } from './exportToFile';
import { costReportAtom } from '../../state/costState';

const FORMATS = [ExportFormat.CSV, ExportFormat.XLSX];

// One compact menu, in the page header's toolbar so it stays reachable however
// long the page gets. The menu itself sits outside the toolbar, which only
// lays out its buttons.
export default function ExportButtons() {
  // Read on click rather than subscribing, so the button doesn't re-render on
  // every input change.
  const store = useStore();
  const [open, setOpen] = useState(false);
  // The toolbar renders the visible button inside itself, with the same id;
  // the menu hangs from that one, as the host has no height of its own.
  const [opener, setOpener] = useState<HTMLElement | undefined>();

  return (
    <>
      <ToolbarButton
        id="export-menu-button"
        icon="download"
        endIcon="slim-arrow-down"
        design="Transparent"
        text="Export"
        accessibleDescription="Opens a menu of file formats"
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
            const format = FORMATS.find(
              (option) => option === event.detail.item.dataset.format,
            );
            if (format) exportToFile(store.get(costReportAtom), format);
          }}
        >
          {FORMATS.map((format) => (
            <MenuItem
              key={format}
              text={`Export as ${format}`}
              data-format={format}
            />
          ))}
        </Menu>,
        document.body,
      )}
    </>
  );
}

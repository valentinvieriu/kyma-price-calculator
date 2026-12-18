import { type ReactNode, useState } from 'react';
import { sourceOf } from '@ui-sdk/core';
import { usePart, usePrimitive } from '@ui-sdk/react/primitive';
import { Panel, type PanelPropTypes } from '@ui5/webcomponents-react/Panel';
import { disclosure } from '../../ui/overlays/openPrimitive';

interface Props {
  title: string;
  accessibleName?: string;
  children: ReactNode;
  className?: string;
  headerLevel?: PanelPropTypes['headerLevel'];
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export default function Disclosure({
  title,
  accessibleName,
  children,
  className = '',
  headerLevel = 'H2',
  open: controlled,
  onOpenChange,
}: Props) {
  const [expanded, setExpanded] = useState(false);
  const open = controlled ?? expanded;
  const name = accessibleName ?? title;
  const handle = usePrimitive(disclosure, {
    open,
    onOpenChange(next, details) {
      if (typeof next !== 'boolean') return details.cancel();
      if (controlled === undefined) setExpanded(next);
      onOpenChange?.(next);
    },
  });
  const panel = (
    <Panel
      className={`disclosure ${className}`}
      accessibleName={name}
      headerText={title}
      headerLevel={headerLevel}
      collapsed={!open}
      noAnimation
      onToggle={(event) => {
        handle.api.setOpen(!event.target.collapsed, sourceOf());
      }}
    >
      {open && children}
    </Panel>
  );
  return usePart(
    handle,
    'root',
    {},
    { 'aria-label': name, render: panel },
    'div',
  );
}

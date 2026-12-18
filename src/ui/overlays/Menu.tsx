import { Fragment, useId, useState } from 'react';
import { Button } from '@ui5/webcomponents-react/Button';
import { Menu as UI5Menu } from '@ui5/webcomponents-react/Menu';
import { MenuItem } from '@ui5/webcomponents-react/MenuItem';
import { MenuSeparator } from '@ui5/webcomponents-react/MenuSeparator';

interface Item {
  label: string;
  onSelect: () => void;
  icon?: string;
  disabled?: boolean;
  separatorBefore?: boolean;
}

interface Props {
  label: string;
  icon?: string;
  iconOnly?: boolean;
  className?: string;
  id?: string;
  items: readonly Item[];
  manual: true;
}

export default function Menu({
  label,
  icon,
  iconOnly,
  className = '',
  id,
  items,
  manual,
}: Props) {
  const generated = useId();
  const opener = id ?? generated;
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button
        id={opener}
        className={className}
        accessibleName={label}
        accessibilityAttributes={{ hasPopup: 'menu', expanded: open }}
        tooltip={iconOnly ? label : undefined}
        icon={icon}
        endIcon={iconOnly ? undefined : 'slim-arrow-down'}
        design="Transparent"
        data-agent-hidden={manual}
        onClick={() => setOpen(!open)}
      >
        {!iconOnly && label}
      </Button>
      <UI5Menu
        className="kpc-menu"
        opener={opener}
        open={open}
        horizontalAlign="End"
        headerText={label}
        data-agent-hidden={manual}
        onClose={() => setOpen(false)}
      >
        {items.map((item) => (
          <Fragment key={item.label}>
            {item.separatorBefore && <MenuSeparator />}
            <MenuItem
              text={item.label}
              icon={item.icon}
              disabled={item.disabled}
              onClick={() => item.onSelect()}
            />
          </Fragment>
        ))}
      </UI5Menu>
    </>
  );
}

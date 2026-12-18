import { Fragment } from 'react';
import {
  Menu as SdkMenu,
  MenuContent,
  MenuItem,
  MenuItemIcon,
  MenuSeparator,
  MenuTrigger,
} from '@ui-sdk/react/menu';
import { Icon } from '@ui5/webcomponents-react';
import '../actions/actions.css';
import './Menu.css';

interface Item {
  label: string;
  onSelect: () => void;
  icon?: string;
  disabled?: boolean;
  separatorBefore?: boolean;
  manual?: boolean;
}

interface Props {
  label: string;
  icon?: string;
  iconOnly?: boolean;
  className?: string;
  id?: string;
  items: readonly Item[];
  manual?: boolean;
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
  return (
    <SdkMenu>
      <MenuTrigger
        id={id}
        className={`kpc-button ${className}`}
        aria-label={label}
        title={iconOnly ? label : undefined}
        data-agent-hidden={manual || undefined}
      >
        {icon && <Icon name={icon} mode="Decorative" />}
        {!iconOnly && (
          <>
            {label} <Icon name="slim-arrow-down" mode="Decorative" />
          </>
        )}
      </MenuTrigger>
      <MenuContent
        className="kpc-menu"
        align="end"
        sideOffset={4}
        data-agent-hidden={manual || undefined}
      >
        {items.map((item) => (
          <Fragment key={item.label}>
            {item.separatorBefore && <MenuSeparator />}
            <MenuItem
              value={item.label}
              disabled={item.disabled}
              onSelect={item.onSelect}
              data-agent-hidden={item.manual || undefined}
            >
              {item.icon && (
                <MenuItemIcon>
                  <Icon name={item.icon} mode="Decorative" />
                </MenuItemIcon>
              )}
              {item.label}
            </MenuItem>
          </Fragment>
        ))}
      </MenuContent>
    </SdkMenu>
  );
}

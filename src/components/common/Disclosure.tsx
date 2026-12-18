import type { ReactNode } from 'react';
import {
  Collapsible,
  CollapsiblePanel,
  CollapsibleTrigger,
} from '@ui-sdk/react/collapsible';
import { Icon } from '@ui5/webcomponents-react';
import './Disclosure.css';

interface Props {
  title: string;
  accessibleName?: string;
  children: ReactNode;
  aside?: ReactNode;
  id?: string;
  tabIndex?: number;
  className?: string;
  headerClassName?: string;
  headingLevel?: 'h2' | 'h3' | 'h4' | 'div';
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  keepMounted?: boolean;
}

export default function Disclosure({
  title,
  accessibleName,
  children,
  aside,
  id,
  tabIndex,
  className = '',
  headerClassName = '',
  headingLevel: Header = 'div',
  open,
  onOpenChange,
  keepMounted,
}: Props) {
  return (
    <Collapsible
      id={id}
      className={`disclosure ${className}`}
      tabIndex={tabIndex}
      open={open}
      onOpenChange={onOpenChange}
    >
      <Header className={`disclosure-header ${headerClassName}`}>
        <CollapsibleTrigger
          className="disclosure-title"
          aria-label={accessibleName}
        >
          <Icon name="slim-arrow-right" mode="Decorative" />
          {title}
        </CollapsibleTrigger>
        {aside}
      </Header>
      <CollapsiblePanel keepMounted={keepMounted}>{children}</CollapsiblePanel>
    </Collapsible>
  );
}

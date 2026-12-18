import type { ReactNode } from 'react';
import { Button, type ButtonProps } from '@ui-sdk/react/button';
import { Icon } from '@ui5/webcomponents-react';
import './actions.css';

interface Props {
  className?: string;
  accessibleName?: string;
  children: ReactNode;
  onClick?: ButtonProps['onClick'];
  href?: string;
}

export default function Link({
  className = '',
  accessibleName,
  children,
  onClick,
  href,
}: Props) {
  return (
    <Button
      className={`kpc-link ${className}`}
      aria-label={accessibleName}
      onClick={onClick}
      render={
        href ? (
          <a href={href} target="_blank" rel="noopener noreferrer" />
        ) : undefined
      }
      data-agent-hidden={href ? true : undefined}
    >
      {children}
      {href && (
        <>
          {' '}
          <Icon name="action" mode="Decorative" />
        </>
      )}
    </Button>
  );
}

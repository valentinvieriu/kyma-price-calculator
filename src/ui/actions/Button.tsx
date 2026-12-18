import type { ReactNode } from 'react';
import { Button as SdkButton, type ButtonProps } from '@ui-sdk/react/button';
import { Icon } from '@ui5/webcomponents-react';
import './actions.css';

interface Props extends Omit<ButtonProps, 'children' | 'className' | 'render'> {
  children?: ReactNode;
  className?: string;
  design?: 'Emphasized' | 'Transparent' | 'Default';
  icon?: string;
  accessibleName?: string;
  compact?: boolean;
}

export default function Button({
  icon,
  children,
  design = 'Default',
  compact,
  accessibleName,
  className = '',
  title,
  ...props
}: Props) {
  return (
    <SdkButton
      className={`kpc-button ${className}`}
      data-design={design}
      data-compact={compact || undefined}
      aria-label={accessibleName}
      title={title ?? (children ? undefined : accessibleName)}
      {...props}
    >
      {icon && <Icon name={icon} mode="Decorative" />}
      {children}
    </SdkButton>
  );
}

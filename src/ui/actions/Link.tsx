import type { ReactNode } from 'react';
import { Link as UI5Link } from '@ui5/webcomponents-react/Link';
import useCommand from './useCommand';

interface Props {
  className?: string;
  accessibleName?: string;
  children: ReactNode;
  onClick: () => void;
}

export default function Link({
  className,
  accessibleName,
  children,
  onClick,
}: Props) {
  return useCommand(
    { disabled: false, onPress: onClick },
    accessibleName ?? (typeof children === 'string' ? children : undefined),
    <UI5Link
      className={className}
      accessibleName={accessibleName}
      accessibleRole="Button"
      wrappingType="Normal"
      onClick={() => onClick()}
    >
      {children}
    </UI5Link>,
  );
}

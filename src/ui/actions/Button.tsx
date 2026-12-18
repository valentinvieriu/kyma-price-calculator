import {
  Button as UI5Button,
  type ButtonPropTypes,
} from '@ui5/webcomponents-react/Button';
import useCommand from './useCommand';

interface Props extends Omit<ButtonPropTypes, 'onClick'> {
  onClick: () => void;
  compact?: boolean;
}

export default function Button({
  children,
  design = 'Default',
  disabled = false,
  compact,
  accessibleName,
  className = '',
  title,
  onClick,
  ...props
}: Props) {
  return useCommand(
    { disabled, onPress: onClick },
    accessibleName ?? (typeof children === 'string' ? children : undefined),
    <UI5Button
      className={
        compact ? `ui5-content-density-compact ${className}` : className
      }
      design={design}
      disabled={disabled}
      accessibleName={accessibleName}
      accessibilityAttributes={{
        expanded: props['aria-expanded'],
        // Keep the original ID. UI5 types ID references as lowercase strings.
        controls: props['aria-controls'] as Lowercase<string> | undefined,
      }}
      tooltip={title ?? (children ? undefined : accessibleName)}
      onClick={() => onClick()}
      {...props}
    >
      {children}
    </UI5Button>,
  );
}

import type { CSSProperties } from 'react';
import { Icon } from '@ui5/webcomponents-react/Icon';
import './KindBadge.css';

interface Props {
  icon: string;
  color: string;
  size?: 'small' | 'regular';
}

// The kind of an item as a square in its chart colour. Decorative: the title
// next to it names the kind.
export default function KindBadge({ icon, color, size = 'regular' }: Props) {
  return (
    <span
      className={`kind-badge kind-badge--${size}`}
      style={{ '--kind-color': color } as CSSProperties}
      aria-hidden="true"
    >
      <Icon name={icon} mode="Decorative" />
    </span>
  );
}

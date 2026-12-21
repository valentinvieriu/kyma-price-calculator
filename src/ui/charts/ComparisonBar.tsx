import type { ReactNode } from 'react';
import './ComparisonBar.css';

interface Props {
  label: ReactNode;
  value: number;
  max: number;
}

// One row of a comparison chart. The list supplies a common zero-based
// scale and a formatted value with its unit for every row.
export default function ComparisonBar({ label, value, max }: Props) {
  return (
    <span className="kpc-comparison-bar">
      {label}
      {Number.isFinite(max) && max > 0 && value >= 0 && value <= max && (
        <span className="kpc-comparison-track" aria-hidden="true">
          <span style={{ inlineSize: `${(value / max) * 100}%` }} />
        </span>
      )}
    </span>
  );
}

import type { CSSProperties, ReactNode } from 'react';
import { StatLegendItem, SummaryStat } from '../../state/summaryStat';
import KindBadge from './KindBadge';
import { Icon } from '@ui5/webcomponents-react/Icon';
import './StatSummary.css';

interface StatSummaryProps {
  id: string;
  title: string;
  caption?: ReactNode;
  stats: SummaryStat[];
  legend?: StatLegendItem[];
}

function Stat({
  label,
  value,
  unit,
  detail,
  critical,
  color,
  icon,
  glyph,
  parts,
}: SummaryStat) {
  return (
    <div
      className={`stat-tile${critical ? ' stat-tile--critical' : ''}`}
      style={color ? ({ '--stat-color': color } as CSSProperties) : undefined}
    >
      <dt>
        {color &&
          (icon ? (
            <KindBadge icon={icon} color={color} size="small" />
          ) : (
            <span className="stat-tile-swatch" aria-hidden="true" />
          ))}
        {glyph && (
          <Icon name={glyph} mode="Decorative" className="stat-tile-glyph" />
        )}
        {label}
      </dt>
      <dd className="stat-tile-value">
        {value}
        {unit && (
          <>
            {' '}
            <span className="stat-tile-unit">{unit}</span>
          </>
        )}
      </dd>
      {/* The legend and the detail state the same split in words. */}
      {parts && (
        <dd className="stat-tile-parts" aria-hidden="true">
          {parts.map((part) => (
            <span
              key={part.label}
              style={{
                inlineSize: `${part.share * 100}%`,
                background: part.color,
              }}
            />
          ))}
        </dd>
      )}
      {detail && <dd className="stat-tile-detail">{detail}</dd>}
    </div>
  );
}

// A section's totals as a row of KPI tiles on a canvas inset, after the
// Fiori analytical card header: each figure is its own segment, so the eye
// lands on one number at a time. When the figures split a whole, a share bar
// above them shows the split; the tiles carry the same shares as text.
export default function StatSummary({
  id,
  title,
  caption,
  stats,
  legend,
}: StatSummaryProps) {
  const shares = stats.filter(({ share }) => share && share > 0);

  return (
    <section id={id} className="stat-summary" aria-labelledby={`${id}-title`}>
      <div className="stat-summary-head">
        <h4 id={`${id}-title`} className="section-subheading">
          {title}
        </h4>
        {caption && <span className="stat-summary-caption">{caption}</span>}
      </div>
      {shares.length > 0 && (
        <div className="stat-summary-shares" aria-hidden="true">
          {shares.map(({ label, share, color }) => (
            <span key={label} style={{ flexGrow: share, background: color }} />
          ))}
        </div>
      )}
      <dl>
        {stats.map((stat) => (
          <Stat key={stat.label} {...stat} />
        ))}
      </dl>
      {legend && (
        <ul className="stat-summary-legend">
          {legend.map(({ label, color, detail }) => (
            <li key={label}>
              <span
                className="stat-tile-swatch"
                style={{ '--stat-color': color } as CSSProperties}
                aria-hidden="true"
              />
              {label}
              {detail && (
                <span className="stat-summary-legend-detail">{detail}</span>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

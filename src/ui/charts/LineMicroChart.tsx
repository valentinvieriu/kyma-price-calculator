import './LineMicroChart.css';

interface Props {
  // The first and last x define the time span. Keep the same span and
  // value range across charts that will be compared side by side.
  points: readonly { x: number; y: number }[];
  valueRange: readonly [min: number, max: number];
  interpolation?: 'linear' | 'step';
  // One short caption per equal interval, centred under the plot.
  periodLabels?: readonly string[];
  // Pass null only when adjacent text already explains the chart.
  accessibleName: string | null;
}

export default function LineMicroChart({
  points,
  valueRange: [min, max],
  interpolation = 'linear',
  periodLabels,
  accessibleName,
}: Props) {
  if (points.length < 2 || !(max > min)) return null;
  const start = points[0].x;
  const span = points[points.length - 1].x - start;
  if (!Number.isFinite(span) || span <= 0 || !Number.isFinite(max - min)) {
    return null;
  }

  // Leave room for the stroke at both extremes and a small band of
  // colour beneath a series that stays at the bottom of the scale.
  let line = '';
  for (const [index, { x, y }] of points.entries()) {
    if (
      !Number.isFinite(x) ||
      !Number.isFinite(y) ||
      (index > 0 && x < points[index - 1].x) ||
      y < min ||
      y > max
    ) {
      return null;
    }
    const position = ((x - start) / span) * 100;
    const height = 20 - ((y - min) / (max - min)) * 18;
    if (index === 0) line = `M0 ${height}`;
    else if (interpolation === 'step') line += ` H${position} V${height}`;
    else line += ` L${position} ${height}`;
  }

  return (
    <span
      className="kpc-line-micro-chart"
      role={accessibleName ? 'img' : undefined}
      aria-label={accessibleName ?? undefined}
      aria-hidden={accessibleName ? undefined : true}
    >
      <svg viewBox="0 0 100 25" aria-hidden="true">
        <path
          d="M0 2 H100"
          stroke="var(--ds-rule-group)"
          strokeDasharray="2.5 2.5"
        />
        <path d={`${line} V25 H0 Z`} fill="currentColor" opacity="0.18" />
        <path
          d={line}
          stroke="currentColor"
          strokeLinejoin="round"
          strokeWidth="1.5"
          fill="none"
        />
      </svg>
      {periodLabels && (
        <span className="kpc-line-micro-chart-labels">
          {periodLabels.map((label, index) => (
            <span key={index}>{label}</span>
          ))}
        </span>
      )}
    </span>
  );
}

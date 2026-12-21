import type { LoadProfile } from '../../state/nodes/loadProfiles';
import LineMicroChart from '../../ui/charts/LineMicroChart';

const DAY_LABELS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

// Centre the example peaks in each day. The width of each peak reflects
// the unrounded hours, even when the option describes them in whole hours.
export default function LoadWeek({
  profile,
  showDays,
}: {
  profile: LoadProfile;
  showDays?: boolean;
}) {
  const { peakDays, peakHours } = profile;
  const points = [{ x: 0, y: 0 }];
  for (let day = 0; day < peakDays; day++) {
    const start = day * 24 + (24 - peakHours) / 2;
    points.push({ x: start, y: 1 }, { x: start + peakHours, y: 0 });
  }
  points.push({ x: DAY_LABELS.length * 24, y: 0 });

  return (
    <LineMicroChart
      points={points}
      valueRange={[0, 1]}
      interpolation="step"
      periodLabels={showDays ? DAY_LABELS : undefined}
      accessibleName={null}
    />
  );
}

import type { ReactNode } from 'react';
import { Radio, RadioGroup } from '@ui-sdk/react/radio';
import { useAtomValue, useSetAtom } from 'jotai';
import { costRangeAtom } from '../../state/costState';
import { selectedScenarioAtom } from '../../state/scenarioState';
import {
  buildCostRangeView,
  costRangeViewAtom,
} from '../../state/breakdown/scenarioOptions';

const percent = (fraction: number) => `${fraction * 100}%`;

interface RangeFigure {
  key: string;
  id: string;
  label: string;
  value: string;
  // A third line, only where it tells something the figure does not.
  detail?: string;
}

interface RangeTrack {
  // Fractions of the maximum cost, 0..1.
  minWidth: number;
  scaleOutWidth: number;
  markerPosition: number;
}

interface CostRangeBlockProps {
  title: string;
  // At the end of the title line.
  aside?: ReactNode;
  track: RangeTrack | null;
  figures: RangeFigure[];
  // The figure the marker stands for.
  selected: string;
  // Name of the group of figures for assistive technology.
  legend: string;
  ariaLabel: string;
  readOnly?: boolean;
  onSelect?: (key: string) => void;
  // A sentence under the figures.
  children?: ReactNode;
}

function Figure({ figure }: { figure: RangeFigure }) {
  const { label, value, detail } = figure;
  return (
    <>
      <span className="cost-range-label">{label}</span>
      <span className="cost-range-value">{value}</span>
      {detail && <span className="cost-range-detail">{detail}</span>}
    </>
  );
}

// Only Advanced lets the reader inspect a different scenario. A bill or a
// shared explanation must never offer an edit to the underlying estimate.
export function CostRangeBlock({
  title,
  aside,
  track,
  figures,
  selected,
  legend,
  ariaLabel,
  readOnly,
  onSelect,
  children,
}: CostRangeBlockProps) {
  return (
    <section id="cost-range" className="cost-range" aria-label={ariaLabel}>
      <div className="cost-range-head">
        <span className="cost-range-title">{title}</span>
        {aside}
      </div>
      {track && (
        <div className="cost-range-track" aria-hidden="true">
          <div
            className="cost-range-min"
            style={{ width: percent(track.minWidth) }}
          />
          {track.scaleOutWidth > 0 && (
            <div
              className="cost-range-scale-out"
              style={{ width: percent(track.scaleOutWidth) }}
            />
          )}
          <div
            className="cost-range-marker"
            style={{ left: percent(track.markerPosition) }}
          />
        </div>
      )}
      {track &&
        (readOnly ? (
          <div className="cost-range-labels">
            {figures.map((figure) => (
              <div
                key={figure.key}
                id={figure.id}
                className="cost-range-card"
                aria-current={figure.key === selected}
              >
                <Figure figure={figure} />
              </div>
            ))}
          </div>
        ) : (
          <RadioGroup
            className="cost-range-labels"
            aria-label={legend}
            value={selected}
            onValueChange={(key, details) => {
              if (!key || !figures.some((figure) => figure.key === key))
                return details.cancel();
              onSelect?.(key);
            }}
          >
            {figures.map((figure) => (
              <Radio
                key={figure.key}
                id={figure.id}
                className="cost-range-card"
                value={figure.key}
              >
                <Figure figure={figure} />
              </Radio>
            ))}
          </RadioGroup>
        ))}
      {children}
    </section>
  );
}

// How far the bill can move when the autoscaler adds nodes: from every pool
// at its minimum to every pool at its maximum, with the inspected scenario
// marked. Choosing a scenario focuses the rows and the cost flow on that
// point. Read only, the estimate is marked and the figures are plain text.
export default function CostRange({ readOnly }: { readOnly?: boolean }) {
  const live = useAtomValue(costRangeViewAtom);
  const range = useAtomValue(costRangeAtom);
  const setScenario = useSetAtom(selectedScenarioAtom);
  const { canScale, loadLabel, scenario, options, ...track } = readOnly
    ? buildCostRangeView(range, 'estimated', live.canScale, live.loadLabel)
    : live;
  if (!canScale) return null;

  return (
    <CostRangeBlock
      title="With Autoscaling"
      aside={
        <span className="cost-range-load">
          Estimated load: {loadLabel}
          {!readOnly && loadLabel !== 'Set per pool' && ' · set in each pool'}
        </span>
      }
      track={track}
      figures={options}
      selected={scenario}
      legend="Autoscaling scenario"
      ariaLabel="Cost range with autoscaling"
      readOnly={readOnly}
      onSelect={(key) => setScenario(key as typeof scenario)}
    />
  );
}

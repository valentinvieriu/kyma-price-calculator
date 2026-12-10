import { useId } from 'react';
import { useAtomValue, useSetAtom } from 'jotai';
import { selectedScenarioAtom } from '../../state/scenarioState';
import { costRangeViewAtom } from '../../state/breakdown/scenarioOptions';

const percent = (fraction: number) => `${fraction * 100}%`;

// How far the bill can move when the autoscaler adds nodes: from every pool
// at its minimum to every pool at its maximum. Clicking a scenario focuses the
// headline, equation and breakdown on that point in the range.
export default function CostRange() {
  const { canScale, loadLabel, scenario, options, ...track } =
    useAtomValue(costRangeViewAtom);
  const setScenario = useSetAtom(selectedScenarioAtom);
  const groupName = useId();
  if (!canScale) return null;

  return (
    <section
      id="cost-range"
      className="cost-range"
      aria-label="Cost range with autoscaling"
    >
      <div className="cost-range-head">
        <span className="cost-range-title">With autoscaling</span>
        <span className="cost-range-load">
          Load: {loadLabel} · select to inspect
        </span>
      </div>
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
      <fieldset className="cost-range-labels">
        <legend className="cost-range-legend">Autoscaling scenario</legend>
        {options.map(({ key, id, label, value, detail }) => (
          <label key={key} id={id} className="cost-range-option">
            <input
              type="radio"
              name={groupName}
              className="cost-range-input"
              checked={scenario === key}
              onChange={() => setScenario(key)}
            />
            <span className="cost-range-card">
              <span className="cost-range-label">{label}</span>
              <span className="cost-range-value">{value}</span>
              <span className="cost-range-detail">{detail}</span>
            </span>
          </label>
        ))}
      </fieldset>
    </section>
  );
}

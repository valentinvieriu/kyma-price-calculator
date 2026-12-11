import { CSSProperties, useLayoutEffect, useRef, useState } from 'react';
import { formatNumber, plural } from '../../utils/format';
import {
  ClusterPlan,
  KYMA_APP,
} from '../../calculatorFunctions/sizing/planCluster';
import './ClusterPicture.css';

// One colour per application, in the order of the list: the SAP Blue palette
// at full strength, each with the label colour that reads on it.
const DARK = 'var(--sapContent_ContrastTextColor, #fff)';
const LIGHT = 'var(--sapTextColor, #1d2d3e)';
const COLORS = [
  { fill: 'var(--kpc-app-1)', text: DARK },
  { fill: 'var(--kpc-app-2)', text: LIGHT },
  { fill: 'var(--kpc-app-3)', text: DARK },
  { fill: 'var(--kpc-app-4)', text: LIGHT },
  { fill: 'var(--kpc-app-5)', text: DARK },
  { fill: 'var(--kpc-app-6)', text: LIGHT },
  { fill: 'var(--kpc-app-7)', text: DARK },
  { fill: 'var(--kpc-app-8)', text: LIGHT },
  { fill: 'var(--kpc-app-9)', text: DARK },
];
const MODULES_COLOR = { fill: 'var(--kpc-modules)', text: LIGHT };

export const appColor = (index: number) => COLORS[index % COLORS.length];

// Beyond this the machines get too small to read; the rest is counted.
const MAX_DRAWN = 40;

interface Props {
  plan: ClusterPlan;
  // Names of the applications, by their index in the plan.
  names: string[];
  // Machines the cluster grows to at busy times.
  peakNodes?: number;
  // The legend under the picture; one picture of several can carry it.
  legend?: boolean;
  // A strip for a side card: machines in one short row.
  size?: 'compact';
  // For several pictures side by side to share one scale: the drawing size,
  // otherwise picked from this picture's own machine count.
  density?: Density;
  // The memory (GiB) that fills a full-height machine, otherwise this
  // picture's own machine size; with the largest of all pictures, a machine
  // is as tall as its memory across pictures.
  referenceGib?: number;
}

type Density = 'large' | 'medium' | 'small';

// How small to draw this many machines.
export const densityFor = (machines: number): Density =>
  machines <= 4 ? 'large' : machines <= 12 ? 'medium' : 'small';

const gib = (value: number) => `${formatNumber(value, 2)} GiB`;

// Height of the inside of a machine, by drawing size (see the stylesheet):
// a label needs 16 px, below that it stays out.
const BODY_PX = { large: 167, medium: 119, small: 69 };
const COMPACT_BODY_PX = 80;
const COMPACT_SMALL_PX = 48;
const MIN_LABEL_PX = 16;
// A 12px bold label is about this wide per character, plus its padding.
const LABEL_CHAR_PX = 6.8;
const LABEL_PAD_PX = 10;

const MODULES_NAME = 'Kyma modules and cluster services';

// The cluster drawn to scale: every machine as a box as tall as its memory,
// filled from the bottom with what the system keeps, the Kyma modules and cluster
// services and the applications that run on it. What stays empty is free.
export default function ClusterPicture({
  plan,
  names,
  peakNodes,
  legend = true,
  size,
  density: sharedDensity,
  referenceGib,
}: Props) {
  const pictureRef = useRef<HTMLDivElement>(null);
  const [bodyWidth, setBodyWidth] = useState(0);
  useLayoutEffect(() => {
    const picture = pictureRef.current;
    if (!picture) return;
    const measure = () => {
      const body = picture.querySelector('.cluster-machine-body');
      setBodyWidth(body ? body.getBoundingClientRect().width : 0);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(picture);
    return () => observer.disconnect();
  }, []);
  const extra = Math.max(0, (peakNodes ?? plan.nodes) - plan.nodes);
  const total = plan.nodes + extra;
  const density = sharedDensity ?? densityFor(total);
  const drawn = plan.machines.slice(0, MAX_DRAWN);
  const drawnExtra = Math.min(extra, MAX_DRAWN - drawn.length);
  const hidden = total - drawn.length - drawnExtra;
  const nominal = plan.vmSize.memoryGib;
  // The machine's height against the tallest one; parts are shares of the
  // machine itself.
  const scale = Math.min(1, nominal / (referenceGib ?? nominal));
  const share = (value: number) => `${Math.min(100, (value / nominal) * 100)}%`;
  const tall = (value: number) =>
    (value / nominal) *
      scale *
      (size === 'compact'
        ? density === 'small'
          ? COMPACT_SMALL_PX
          : COMPACT_BODY_PX
        : BODY_PX[density]) >=
    MIN_LABEL_PX;
  // A label that does not fit is left out, not cut off with an ellipsis; the
  // tooltip and the legend still name the application.
  const wide = (label: string) =>
    bodyWidth === 0 || label.length * LABEL_CHAR_PX + LABEL_PAD_PX <= bodyWidth;
  const bodyStyle =
    scale < 1
      ? { height: `calc(var(--machine-height) * ${scale})` }
      : undefined;
  const nameOf = (app: number) =>
    app === KYMA_APP ? MODULES_NAME : (names[app] ?? 'Application');
  const labelOf = (app: number, count: number) =>
    `${app === KYMA_APP ? 'Kyma' : nameOf(app)}${count > 1 ? ` ×${count}` : ''}`;

  const summary = `${plural(plan.nodes, 'machine')} with ${nominal} GiB each, ${gib(plan.reservedGib)} of each kept by the system. ${drawn
    .map(
      ({ parts }, index) =>
        `Machine ${index + 1}: ${
          parts
            .map(
              ({ app, gib: amount, count }) =>
                `${count > 1 ? `${count} × ` : ''}${nameOf(app)} ${gib(amount)}`,
            )
            .join(', ') || 'empty'
        }.`,
    )
    .join(
      ' ',
    )}${plan.nodes > drawn.length ? ` ${plan.nodes - drawn.length} more machines are similar.` : ''}${extra > 0 ? ` Grows to ${total} machines at busy times.` : ''}`;

  return (
    <div
      className={`cluster-wrap${size === 'compact' ? ' cluster-wrap--compact' : ''}`}
    >
      <div
        ref={pictureRef}
        className={`cluster cluster--${density}${size === 'compact' ? ' cluster--compact' : ''}`}
        style={{ '--machines': drawn.length + drawnExtra } as CSSProperties}
        aria-hidden="true"
      >
        {drawn.map((machine, index) => (
          <div className="cluster-machine" key={index}>
            <div className="cluster-machine-body" style={bodyStyle}>
              <div
                className="cluster-reserved"
                style={{ height: share(plan.reservedGib) }}
                title={`Kept by Kubernetes and the system (kubelet, node agents and, with Istio, its CNI): ${gib(plan.reservedGib)}`}
              />
              {machine.parts.map(({ app, gib: amount, count }) => (
                <div
                  key={app}
                  className={`cluster-part${app === KYMA_APP ? ' cluster-part--modules' : ''}`}
                  style={
                    {
                      height: share(amount * count),
                      '--part-color': (app === KYMA_APP
                        ? MODULES_COLOR
                        : appColor(app)
                      ).fill,
                      '--part-text': (app === KYMA_APP
                        ? MODULES_COLOR
                        : appColor(app)
                      ).text,
                    } as CSSProperties
                  }
                  title={`${nameOf(app)}: ${count > 1 ? `${count} × ` : ''}${gib(amount)}`}
                >
                  {tall(amount * count) && wide(labelOf(app, count)) && (
                    <span className="cluster-part-label">
                      {labelOf(app, count)}
                    </span>
                  )}
                </div>
              ))}
            </div>
            <span className="cluster-machine-caption">
              {gib(Math.max(0, plan.allocatableGib - machine.usedGib))} free
            </span>
          </div>
        ))}
        {Array.from({ length: drawnExtra }, (_, index) => (
          <div className="cluster-machine cluster-machine--peak" key={index}>
            <div className="cluster-machine-body" style={bodyStyle} />
            <span className="cluster-machine-caption">at busy times</span>
          </div>
        ))}
        {hidden > 0 && (
          <span className="cluster-more">+{formatNumber(hidden)} more</span>
        )}
      </div>
      <p className="cluster-sr-only">{summary}</p>
      {legend && (
        <ul className="cluster-legend" aria-hidden="true">
          {names.map((name, index) => (
            <li key={index}>
              <span
                className="cluster-swatch"
                style={
                  { '--part-color': appColor(index).fill } as CSSProperties
                }
              />
              {name}
            </li>
          ))}
          <li>
            <span className="cluster-swatch cluster-swatch--modules" />
            {/* The strip is for a narrow card: a shorter name keeps the legend
                to fewer lines. The tooltips carry the full one. */}
            {size === 'compact' ? 'Kyma modules' : MODULES_NAME}
          </li>
          <li>
            <span className="cluster-swatch cluster-swatch--reserved" />
            Kept by the system
          </li>
        </ul>
      )}
    </div>
  );
}

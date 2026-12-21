import { CSSProperties, useLayoutEffect, useRef, useState } from 'react';
import { formatNumber, plural } from '../../utils/format';
import {
  ClusterPlan,
  KYMA_APP,
  spareMemoryGib,
  zoneForNode,
  ZONES,
} from '../../calculatorFunctions/sizing/planCluster';
import './ClusterPicture.css';

// One colour per application, in the order of the list: the SAP Blue palette
// at full strength, each with the label colour that reads on it.
const DARK = 'var(--ds-text-contrast)';
const LIGHT = 'var(--ds-text)';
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
  names: string[];
  peakNodes?: number;
  showZones?: boolean;
}

const gib = (value: number) => `${formatNumber(value, 2)} GiB`;
const MODULES_NAME = 'Kyma modules and cluster services';

export default function ClusterPicture({
  plan,
  names,
  peakNodes,
  showZones,
}: Props) {
  const firstNode = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const node = firstNode.current;
    if (!node) return;
    // The node also changes size when an edit adds another column.
    const measure = () =>
      setSize({ width: node.clientWidth, height: node.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const extra = Math.max(0, (peakNodes ?? plan.nodes) - plan.nodes);
  const total = plan.nodes + extra;
  const drawn = plan.machines.slice(0, MAX_DRAWN);
  const drawnExtra = Math.min(extra, MAX_DRAWN - drawn.length);
  const hidden = total - drawn.length - drawnExtra;
  const nominal = plan.vmSize.memoryGib;
  const nameOf = (app: number) =>
    app === KYMA_APP ? MODULES_NAME : (names[app] ?? 'Application');
  const summary = drawn.map(({ parts }, index) => {
    const items = parts.map(
      ({ app, gib: amount, count }) =>
        `${count > 1 ? `${count} × ` : ''}${nameOf(app)} ${gib(amount)}`,
    );
    const location = showZones ? ` in zone ${zoneForNode(index) + 1}` : '';
    return `Node ${formatNumber(index + 1)}${location} holds ${items.join(', ')}.`;
  });
  const grouped = showZones && total <= 12;

  return (
    <div className="cluster-wrap" data-agent-hidden>
      <div className="cluster-memory">
        <span>
          {plural(plan.nodes, 'node')} × {gib(nominal)}
        </span>
        {plan.fits && (
          <span>
            {gib(spareMemoryGib(plan))} spare{' '}
            {extra ? 'at normal load' : 'in total'}
          </span>
        )}
      </div>
      <div
        className={
          grouped
            ? 'cluster cluster--zones'
            : total > 12
              ? 'cluster cluster--small'
              : 'cluster'
        }
        aria-hidden="true"
      >
        {grouped &&
          Array.from({ length: ZONES }, (_, index) => (
            <span key={`zone-${index}`} className="cluster-zone">
              Zone {formatNumber(index + 1)}
            </span>
          ))}
        {drawn.map((machine, index) => (
          <div
            className="cluster-machine"
            key={index}
            ref={index === 0 ? firstNode : undefined}
          >
            <div
              className="cluster-reserved"
              style={{ height: `${(plan.reservedGib / nominal) * 100}%` }}
              title={`Kubernetes and the system reserve ${gib(plan.reservedGib)} per node`}
            />
            {machine.parts.map(({ app, gib: amount, count }) => {
              const color = app === KYMA_APP ? MODULES_COLOR : appColor(app);
              const share = (amount * count) / nominal;
              const label = `${app === KYMA_APP ? 'Kyma' : nameOf(app)}${count > 1 ? ` ×${count}` : ''}`;
              // Short or narrow bands keep their name in the legend.
              const fitsLabel =
                size.height * share >= 16 &&
                label.length * 6.8 + 10 <= size.width;
              return (
                <div
                  key={app}
                  className="cluster-part"
                  style={
                    {
                      height: `${share * 100}%`,
                      '--part-color': color.fill,
                      '--part-text': color.text,
                    } as CSSProperties
                  }
                  title={`${nameOf(app)} · ${count > 1 ? `${count} × ` : ''}${gib(amount)}`}
                >
                  {fitsLabel && (
                    <span className="cluster-part-label">{label}</span>
                  )}
                </div>
              );
            })}
          </div>
        ))}
        {Array.from({ length: drawnExtra }, (_, index) => (
          <div
            className="cluster-machine cluster-machine--peak"
            key={`peak-${index}`}
          >
            {total <= 12 && 'Peak'}
          </div>
        ))}
        {hidden > 0 && (
          <span className="cluster-more">+{formatNumber(hidden)} more</span>
        )}
      </div>
      <span className="visually-hidden">
        The system reserves {gib(plan.reservedGib)} per node.{' '}
        {summary.join(' ')}
        {plan.nodes > drawn.length &&
          ` ${plural(plan.nodes - drawn.length, 'node')} omitted.`}
        {extra > 0 && ` Up to ${plural(total, 'node')} at busy times.`}
      </span>
      <ul className="cluster-legend" aria-hidden="true">
        {names.map((name, index) => (
          <li key={index}>
            <span
              className="cluster-swatch"
              style={{ '--part-color': appColor(index).fill } as CSSProperties}
            />
            {name}
          </li>
        ))}
        {plan.servicesGib > 0 && (
          <li>
            <span className="cluster-swatch cluster-swatch--modules" />
            Kyma services
          </li>
        )}
        <li>
          <span className="cluster-swatch cluster-swatch--reserved" />
          System
        </li>
        {extra > 0 && (
          <li>
            <span className="cluster-swatch cluster-swatch--peak" />
            {plural(extra, 'extra node')} at peak
          </li>
        )}
      </ul>
    </div>
  );
}

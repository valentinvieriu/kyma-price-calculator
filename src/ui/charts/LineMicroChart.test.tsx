// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vite-plus/test';
import LineMicroChart from './LineMicroChart';

afterEach(cleanup);

test('a standalone trend keeps unequal time intervals and a fixed value scale', () => {
  const name = 'Temperature rose from −5 to 5 degrees and then fell to −5';
  render(
    <LineMicroChart
      accessibleName={name}
      points={[
        { x: 10, y: -5 },
        { x: 11, y: 5 },
        { x: 14, y: -5 },
      ]}
      valueRange={[-5, 15]}
    />,
  );
  const chart = screen.getByRole('img', { name });
  expect(chart.querySelector('path[fill="none"]')?.getAttribute('d')).toBe(
    'M0 20 L25 11 L100 20',
  );
  expect(chart.textContent).toBe('');
});

test('a step holds its value until the next point and can accompany equivalent text', () => {
  const { container } = render(
    <LineMicroChart
      accessibleName={null}
      interpolation="step"
      points={[
        { x: 0, y: 2 },
        { x: 2, y: 8 },
        { x: 4, y: 8 },
      ]}
      valueRange={[2, 8]}
      periodLabels={['AM', 'PM']}
    />,
  );
  expect(screen.queryByRole('img')).toBeNull();
  expect(container.firstElementChild?.getAttribute('aria-hidden')).toBe('true');
  expect(container.querySelector('path[fill="none"]')?.getAttribute('d')).toBe(
    'M0 20 H50 V2 H100 V2',
  );
  expect(container.textContent).toBe('AMPM');
});

test('insufficient data or an invalid scale leaves the surrounding text intact', () => {
  const points = [
    { x: 1, y: 1 },
    { x: 2, y: 3 },
  ];
  const { container } = render(
    <>
      No trend available
      <LineMicroChart accessibleName={null} points={[]} valueRange={[0, 3]} />
      <LineMicroChart
        accessibleName={null}
        points={points}
        valueRange={[0, 0]}
      />
      <LineMicroChart
        accessibleName={null}
        points={points}
        valueRange={[0, 2]}
      />
    </>,
  );
  expect(container.querySelector('svg')).toBeNull();
  expect(container.textContent).toBe('No trend available');
});

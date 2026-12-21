// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vite-plus/test';
import ComparisonBar from './ComparisonBar';

afterEach(cleanup);

test('comparison rows retain their text and share a scale', () => {
  render(
    <>
      <ComparisonBar label="2 GiB/vCPU" value={2} max={8} />
      <ComparisonBar label="4 GiB/vCPU" value={4} max={8} />
    </>,
  );
  const bar = (label: string) =>
    screen
      .getByText(label)
      .querySelector<HTMLElement>('[aria-hidden="true"] > span');
  expect(bar('2 GiB/vCPU')?.style.inlineSize).toBe('25%');
  expect(bar('4 GiB/vCPU')?.style.inlineSize).toBe('50%');
});

test('an invalid scale or value leaves the label alone', () => {
  const { container } = render(
    <>
      <ComparisonBar label="No scale" value={0} max={0} />
      <ComparisonBar label="Out of range" value={9} max={8} />
    </>,
  );
  expect(container.querySelector('[aria-hidden]')).toBeNull();
  expect(container.textContent).toBe('No scaleOut of range');
});

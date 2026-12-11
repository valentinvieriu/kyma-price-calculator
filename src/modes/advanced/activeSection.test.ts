import { describe, expect, test } from 'vite-plus/test';
import { activeTab, SECTIONS, SectionBox, TABS } from './activeSection';

const box = (tab: string, top: number, bottom: number): SectionBox => ({
  tab,
  top,
  bottom,
});
const view = { visibleTop: 100, visibleBottom: 700, firstTab: 'a' };

describe('sections', () => {
  test('every section of a tab is listed in page order', () => {
    expect(SECTIONS.map(({ id }) => id)).toEqual([
      'node-pools-section',
      'cluster-section',
      'storage-section',
      'services-section',
      'billing-section',
      'provision-section',
    ]);
    expect(SECTIONS.find(({ id }) => id === 'cluster-section')?.tab).toBe(
      TABS[0].id,
    );
  });
});

describe('activeTab', () => {
  test('the first tab is active before any section reaches the line', () => {
    expect(
      activeTab({
        ...view,
        boxes: [box('a', 300, 500), box('b', 500, 900)],
        line: 200,
        atEnd: false,
      }),
    ).toBe('a');
  });

  test('the last section above the line wins', () => {
    expect(
      activeTab({
        ...view,
        boxes: [box('a', -500, -100), box('b', 100, 400), box('c', 600, 900)],
        line: 250,
        atEnd: false,
      }),
    ).toBe('b');
  });

  test('a section covered by the same tab keeps that tab', () => {
    expect(
      activeTab({
        ...view,
        boxes: [box('a', -300, 0), box('a', 0, 150), box('b', 400, 800)],
        line: 250,
        atEnd: false,
      }),
    ).toBe('a');
  });

  test('sections that are not rendered are skipped', () => {
    expect(
      activeTab({
        ...view,
        boxes: [box('a', 0, 100), null, box('b', 300, 800)],
        line: 250,
        atEnd: false,
      }),
    ).toBe('a');
  });

  test('at the end the tab with most visible area wins', () => {
    // The line is passed by "a" only, but "c" fills most of the screen.
    expect(
      activeTab({
        ...view,
        boxes: [box('a', 0, 200), box('b', 200, 300), box('c', 300, 700)],
        line: 250,
        atEnd: true,
      }),
    ).toBe('c');
  });

  test('at the end the areas of a tab add up and the sticky top is excluded', () => {
    expect(
      activeTab({
        ...view,
        boxes: [
          box('a', 0, 250), // 150 visible below the sticky top
          box('b', 250, 400), // 150
          box('b', 400, 450), // 50 more
        ],
        line: 250,
        atEnd: true,
      }),
    ).toBe('b');
  });

  test('at the end with nothing visible the line decides', () => {
    expect(
      activeTab({
        ...view,
        boxes: [box('a', -300, -100), box('b', -90, 50)],
        line: 250,
        atEnd: true,
      }),
    ).toBe('b');
  });

  test('a tie goes to the earlier tab', () => {
    expect(
      activeTab({
        ...view,
        boxes: [box('a', 100, 300), box('b', 300, 500)],
        line: 50,
        atEnd: true,
      }),
    ).toBe('a');
  });
});

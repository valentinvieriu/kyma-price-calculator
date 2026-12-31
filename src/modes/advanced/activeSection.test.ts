import { describe, expect, test } from 'vite-plus/test';
import { activeTab, SectionBox, TABS } from './activeSection';

const box = (tab: string, top: number, bottom: number): SectionBox => ({
  tab,
  top,
  bottom,
});
const view = { visibleTop: 100, visibleBottom: 700, firstTab: 'a' };

describe('sections', () => {
  test('each configuration section has its own anchor in page order', () => {
    expect(TABS).toEqual([
      { id: 'app-description-section', text: 'Application Description' },
      { id: 'node-pools-section', text: 'Worker Node Pools' },
      { id: 'storage-section', text: 'Storage' },
      { id: 'services-section', text: 'Additional Services' },
    ]);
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

  test('the services anchor takes over from storage while scrolling', () => {
    expect(
      activeTab({
        ...view,
        boxes: [box('storage', -300, 100), box('services', 100, 400)],
        line: 250,
        atEnd: false,
      }),
    ).toBe('services');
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

  test('at the end the sticky top is excluded', () => {
    expect(
      activeTab({
        ...view,
        boxes: [
          box('a', 0, 250), // 150 visible below the sticky top
          box('b', 250, 450), // 200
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

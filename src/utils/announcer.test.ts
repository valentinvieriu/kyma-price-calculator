import {
  afterEach,
  beforeEach,
  describe,
  expect,
  test,
  vi,
} from 'vite-plus/test';
import { createAnnouncer } from './announcer';

describe('createAnnouncer', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  test('says nothing for the first message', () => {
    const speak = vi.fn();
    createAnnouncer(speak).set('a');
    vi.advanceTimersByTime(5000);
    expect(speak).not.toHaveBeenCalled();
  });

  test('speaks a change after a quiet second, once', () => {
    const speak = vi.fn();
    const announcer = createAnnouncer(speak);
    announcer.set('a');
    announcer.set('b');
    vi.advanceTimersByTime(999);
    expect(speak).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(speak).toHaveBeenCalledExactlyOnceWith('b');
  });

  test('speaks only where a run of changes settled', () => {
    const speak = vi.fn();
    const announcer = createAnnouncer(speak);
    announcer.set('a');
    announcer.set('b');
    vi.advanceTimersByTime(600);
    announcer.set('c');
    vi.advanceTimersByTime(1000);
    expect(speak).toHaveBeenCalledExactlyOnceWith('c');
  });

  test('says nothing when the change is undone in time', () => {
    const speak = vi.fn();
    const announcer = createAnnouncer(speak);
    announcer.set('a');
    announcer.set('b');
    announcer.set('a');
    vi.advanceTimersByTime(2000);
    expect(speak).not.toHaveBeenCalled();
  });

  test('cancel drops a pending message', () => {
    const speak = vi.fn();
    const announcer = createAnnouncer(speak);
    announcer.set('a');
    announcer.set('b');
    announcer.cancel();
    vi.advanceTimersByTime(2000);
    expect(speak).not.toHaveBeenCalled();
  });
});

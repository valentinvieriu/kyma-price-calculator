import { describe, expect, test } from 'vite-plus/test';
import { buildHash, parseHash } from './urlState';

const state = (partial: Partial<ReturnType<typeof parseHash>>) => ({
  mode: 'advanced' as const,
  usage: null,
  config: null,
  guide: null,
  ...partial,
});

describe('parseHash', () => {
  test('opens links from before modes in the full calculator', () => {
    expect(parseHash('#config=abc')).toEqual(
      state({ mode: 'advanced', config: 'abc' }),
    );
  });

  test('only an empty hash opens Home, including the shell home link', () => {
    expect(parseHash('')).toEqual(state({ mode: 'home' }));
    expect(parseHash('#')).toEqual(state({ mode: 'home' }));
    expect(parseHash('#mode=simple')).toEqual(state({ mode: 'simple' }));
    expect(parseHash('#guide=abc')).toEqual(
      state({ mode: 'simple', guide: 'abc' }),
    );
    expect(parseHash('#mode=unknown').mode).toBe('simple');
  });

  test('reads the mode, the answers and the configuration', () => {
    expect(parseHash('#mode=simple&guide=xyz&config=abc')).toEqual(
      state({ mode: 'simple', config: 'abc', guide: 'xyz' }),
    );
    expect(parseHash('#mode=explain&config=abc').mode).toBe('explain');
    expect(parseHash('#mode=advanced').mode).toBe('advanced');
  });

  test('reads a usage statement', () => {
    expect(parseHash('#mode=explain&usage=abc')).toEqual(
      state({ mode: 'explain', usage: 'abc' }),
    );
  });

  test('legacy result links open the same Guided estimate', () => {
    expect(parseHash('#mode=simple&view=result&guide=xyz')).toEqual(
      parseHash('#mode=simple&guide=xyz'),
    );
  });

  test('treats an empty value as absent', () => {
    expect(parseHash('#mode=simple&config=')).toEqual(
      state({ mode: 'simple' }),
    );
  });
});

describe('buildHash', () => {
  test('keeps links to the full calculator as they were', () => {
    expect(buildHash(state({ config: 'abc' }))).toBe('#config=abc');
  });

  test('names the mode when nothing else would open it', () => {
    expect(buildHash(state({ mode: 'advanced' }))).toBe('#mode=advanced');
    expect(buildHash(state({ mode: 'simple' }))).toBe('#mode=simple');
    expect(buildHash(state({ mode: 'simple', config: 'abc' }))).toBe(
      '#mode=simple&config=abc',
    );
    expect(buildHash(state({ mode: 'explain', config: 'abc' }))).toBe(
      '#mode=explain&config=abc',
    );
  });

  test('puts the usage statement after the mode', () => {
    expect(buildHash(state({ mode: 'explain', usage: 'u1' }))).toBe(
      '#mode=explain&usage=u1',
    );
  });

  test('round-trips', () => {
    for (const s of [
      state({ mode: 'home' }),
      state({ mode: 'simple', config: 'abc', guide: 'xyz' }),
      state({ mode: 'advanced' }),
      state({ mode: 'advanced', config: 'abc' }),
      state({ mode: 'explain', usage: 'u1' }),
    ]) {
      expect(parseHash(buildHash(s))).toEqual(s);
    }
  });
});

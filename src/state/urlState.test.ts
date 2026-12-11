import { describe, expect, test } from 'vite-plus/test';
import { buildHash, parseHash } from './urlState';

const state = (partial: Partial<ReturnType<typeof parseHash>>) => ({
  mode: 'advanced' as const,
  usage: null,
  config: null,
  guide: null,
  view: null,
  ...partial,
});

describe('parseHash', () => {
  test('opens links from before modes in the full calculator', () => {
    expect(parseHash('#config=abc')).toEqual(
      state({ mode: 'advanced', config: 'abc' }),
    );
  });

  test('opens the guided questions without a link', () => {
    expect(parseHash('')).toEqual(state({ mode: 'simple' }));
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

  test('reads the view of the guided result', () => {
    expect(parseHash('#mode=simple&view=result&guide=xyz').view).toBe('result');
    // Anything else is the form, so old and odd links keep working.
    expect(parseHash('#mode=simple&view=other&guide=xyz').view).toBeNull();
    expect(parseHash('#mode=simple&guide=xyz').view).toBeNull();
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

  test('puts the view after the mode', () => {
    expect(
      buildHash(
        state({ mode: 'simple', view: 'result', guide: 'g', config: 'c' }),
      ),
    ).toBe('#mode=simple&view=result&guide=g&config=c');
  });

  test('round-trips', () => {
    for (const s of [
      state({ mode: 'simple', config: 'abc', guide: 'xyz' }),
      state({ mode: 'simple', config: 'abc', guide: 'xyz', view: 'result' }),
      state({ mode: 'advanced' }),
      state({ mode: 'advanced', config: 'abc' }),
      state({ mode: 'explain', usage: 'u1' }),
    ]) {
      expect(parseHash(buildHash(s))).toEqual(s);
    }
  });
});

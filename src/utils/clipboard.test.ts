import { describe, expect, test, vi } from 'vite-plus/test';
import { copyText } from './clipboard';

describe('copyText', () => {
  test('writes the text and reports success', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    expect(await copyText('https://x/#a', { writeText })).toBe(true);
    expect(writeText).toHaveBeenCalledWith('https://x/#a');
  });

  test('reports failure when the clipboard rejects', async () => {
    const writeText = vi.fn().mockRejectedValue(new Error('denied'));
    expect(await copyText('x', { writeText })).toBe(false);
  });

  test('reports failure when writing throws synchronously', async () => {
    const writeText = vi.fn(() => {
      throw new Error('blocked');
    });
    expect(await copyText('x', { writeText })).toBe(false);
  });

  test('reports failure when there is no clipboard', async () => {
    expect(await copyText('x', undefined)).toBe(false);
  });
});

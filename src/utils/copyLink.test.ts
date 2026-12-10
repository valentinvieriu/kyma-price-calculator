import { describe, expect, test, vi } from 'vite-plus/test';
import { LINK_COPIED, LINK_COPY_FAILED, copyLink } from './copyLink';

describe('copyLink', () => {
  test('writes the link and confirms', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    expect(await copyLink({ writeText }, 'https://x/#a')).toBe(LINK_COPIED);
    expect(writeText).toHaveBeenCalledWith('https://x/#a');
  });

  test('falls back to a manual hint when the clipboard rejects', async () => {
    const writeText = vi.fn().mockRejectedValue(new Error('denied'));
    expect(await copyLink({ writeText }, 'x')).toBe(LINK_COPY_FAILED);
  });

  test('falls back when there is no clipboard', async () => {
    expect(await copyLink(undefined, 'x')).toBe(LINK_COPY_FAILED);
  });
});

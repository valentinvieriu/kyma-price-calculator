// Puts the text on the clipboard. Resolves to false, never throws, when the
// clipboard is unavailable or access is denied, so callers can fall back to
// telling the user to copy by hand.
export async function copyText(
  text: string,
  clipboard: Pick<Clipboard, 'writeText'> | undefined = globalThis.navigator
    ?.clipboard,
): Promise<boolean> {
  try {
    if (!clipboard) return false;
    await clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

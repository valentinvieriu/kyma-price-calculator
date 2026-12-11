export const LINK_COPIED = 'Link to this estimate copied';
export const LINK_COPY_FAILED =
  'Copy the link from the address bar to share this estimate';

// Puts the link on the clipboard and returns the message to tell the user,
// also when the clipboard is unavailable or access is denied.
export async function copyLink(
  clipboard: Pick<Clipboard, 'writeText'> | undefined,
  href: string,
): Promise<string> {
  try {
    if (!clipboard) return LINK_COPY_FAILED;
    await clipboard.writeText(href);
    return LINK_COPIED;
  } catch {
    return LINK_COPY_FAILED;
  }
}

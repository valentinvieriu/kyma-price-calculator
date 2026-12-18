// The SDK can still list the page behind an open dialog. Hide only sibling
// branches along the path to the top layer, preserving existing privacy marks.
export function isolateDialog(dialog: HTMLElement | null) {
  if (!dialog) return;
  const covered = new Set<Element>();
  const coverSiblings = () => {
    let branch = dialog;
    while (branch !== document.body && branch.parentElement) {
      for (const sibling of branch.parentElement.children) {
        if (sibling === branch || sibling.hasAttribute('data-agent-hidden'))
          continue;
        sibling.setAttribute('data-agent-hidden', 'covered');
        covered.add(sibling);
      }
      branch = branch.parentElement;
    }
  };
  coverSiblings();
  // A resize or a change to the estimate can mount new background actions.
  const observer = new MutationObserver(coverSiblings);
  for (
    let parent = dialog.parentElement;
    parent;
    parent = parent.parentElement
  ) {
    observer.observe(parent, { childList: true });
    if (parent === document.body) break;
  }
  return () => {
    observer.disconnect();
    for (const element of covered) {
      if (element.getAttribute('data-agent-hidden') === 'covered') {
        element.removeAttribute('data-agent-hidden');
      }
    }
  };
}

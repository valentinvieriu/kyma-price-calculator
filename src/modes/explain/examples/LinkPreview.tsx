import { useEffect, useRef, useState } from 'react';

// The Explain page itself, opened with the link in a frame: the real page,
// in a store of its own, so it shows exactly what the link would, including
// whatever Explain learns later. The frame loads the app once; after that
// only its hash changes, replaced in place so the frame adds no entries to
// the history Back walks through.
export default function LinkPreview({ url }: { url: string }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [src] = useState(url);

  useEffect(() => {
    // Wait for a pause in typing before the page reads the link again.
    const timer = setTimeout(() => {
      const element = frame.current;
      if (!element) return;
      try {
        const view = element.contentWindow;
        if (view && view.location.href !== url) view.location.replace(url);
      } catch {
        element.src = url;
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [url]);

  // No sandbox: the frame holds this app, from this origin, and must keep
  // both its scripts and its origin to be steered from here, which would
  // leave a sandbox nothing to restrict.
  return (
    // oxlint-disable-next-line react/iframe-missing-sandbox
    <iframe
      ref={frame}
      data-agent-hidden
      className="examples-preview"
      src={src}
      // Copy Link inside the preview writes the clipboard.
      allow="clipboard-write"
      title="Preview of the Explain page this link opens"
    />
  );
}

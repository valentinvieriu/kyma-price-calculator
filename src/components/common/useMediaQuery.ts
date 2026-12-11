import { useSyncExternalStore } from 'react';

// Follows a CSS media query, for when the layout needs different content
// rather than different styles.
export default function useMediaQuery(query: string) {
  return useSyncExternalStore(
    (notify) => {
      const list = window.matchMedia(query);
      list.addEventListener('change', notify);
      return () => list.removeEventListener('change', notify);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

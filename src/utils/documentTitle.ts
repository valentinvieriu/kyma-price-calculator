import { useEffect } from 'react';

export const PRODUCT = 'Kyma Cost Estimator';

// The browser tab: the page's title, then the product. Each view sets its
// own, so the tab never keeps the name of a page that is gone.
export function useDocumentTitle(pageTitle: string) {
  useEffect(() => {
    document.title = `${pageTitle} — ${PRODUCT}`;
  }, [pageTitle]);
}

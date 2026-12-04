import { useEffect } from 'react';

export function usePageTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} · Harvee E-Learning` : 'Harvee E-Learning';
  }, [title]);
}

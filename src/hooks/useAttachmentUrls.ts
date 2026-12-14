import { useEffect, useMemo, useState } from 'react';
import { loadImageBlob } from '../lib/db';

const EMPTY = new Map<string, string>();

export function useAttachmentUrls(ids: string[]): Map<string, string> {
  const key = useMemo(() => [...new Set(ids)].sort().join('|'), [ids]);
  const [store, setStore] = useState<{ key: string; urls: Map<string, string> }>({
    key: '',
    urls: EMPTY,
  });

  useEffect(() => {
    let cancelled = false;
    const created: string[] = [];
    void (async () => {
      const next = new Map<string, string>();
      for (const id of [...new Set(key.split('|').filter(Boolean))]) {
        try {
          const blob = await loadImageBlob(id);
          if (!blob || cancelled) continue;
          const url = URL.createObjectURL(blob);
          created.push(url);
          next.set(id, url);
        } catch {
          // Ignore unreadable local images.
        }
      }
      if (!cancelled) setStore({ key, urls: next });
    })();
    return () => {
      cancelled = true;
      for (const url of created) URL.revokeObjectURL(url);
    };
  }, [key]);

  return store.key === key ? store.urls : EMPTY;
}

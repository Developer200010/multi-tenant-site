import { useEffect, useState } from 'react';
import { publicApi } from '../services/catalog';

// Categories / themes / amenity groups, fetched once per page load and shared.
let cache = null;
let pending = null;

export default function useCatalogMeta() {
  const [meta, setMeta] = useState(cache);
  useEffect(() => {
    if (cache) return;
    pending ??= publicApi.meta().then((m) => { cache = m; return m; }).finally(() => { pending = null; });
    pending.then(setMeta).catch(() => {});
  }, []);
  return meta;
}

// Helpers for list endpoints: pagination, search and sorting.

export function parsePaging(query, { defaultLimit = 20, maxLimit = 100 } = {}) {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(maxLimit, Math.max(1, parseInt(query.limit, 10) || defaultLimit));
  return { page, limit, skip: (page - 1) * limit };
}

export function pageResult(items, total, { page, limit }) {
  return { items, total, page, limit, pages: Math.max(1, Math.ceil(total / limit)) };
}

// Escape user input before using it in a RegExp (prevents ReDoS / regex injection)
export const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const searchRegex = (q) => (q && String(q).trim() ? new RegExp(escapeRegex(String(q).trim()), 'i') : null);

// "-createdAt" → { createdAt: -1 }, restricted to an allow-list
export function parseSort(sort, allowed, fallback = { createdAt: -1 }) {
  if (!sort) return fallback;
  const desc = sort.startsWith('-');
  const field = desc ? sort.slice(1) : sort;
  return allowed.includes(field) ? { [field]: desc ? -1 : 1 } : fallback;
}

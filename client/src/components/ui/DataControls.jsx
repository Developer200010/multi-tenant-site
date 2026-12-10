import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronLeft, ChevronRight, Search, AlertTriangle } from 'lucide-react';
import Modal from './Modal';
import Button from './Button';

export function Pagination({ page, pages, total, onChange }) {
  const { t } = useTranslation();
  if (!total) return null;
  return (
    <div className="flex items-center justify-between gap-4 px-1 py-3 text-sm text-gray-600">
      <span>{t('common.pageOf', { page, pages, total })}</span>
      <div className="flex gap-1">
        <button disabled={page <= 1} onClick={() => onChange(page - 1)} className="rounded-lg border border-gray-200 bg-white p-2 hover:bg-gray-50 disabled:opacity-40" aria-label={t('common.prev')}>
          <ChevronLeft className="h-4 w-4" />
        </button>
        <button disabled={page >= pages} onClick={() => onChange(page + 1)} className="rounded-lg border border-gray-200 bg-white p-2 hover:bg-gray-50 disabled:opacity-40" aria-label={t('common.next')}>
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

// Debounced search box
export function SearchInput({ value, onChange, placeholder, className = '' }) {
  const [text, setText] = useState(value || '');
  useEffect(() => {
    const id = setTimeout(() => { if (text !== value) onChange(text); }, 350);
    return () => clearTimeout(id);
  }, [text]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className={`relative ${className}`}>
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
      <input
        type="search"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-xl border border-gray-300 bg-white py-2.5 pl-9 pr-3 text-sm outline-none focus:border-brand focus:ring-4 focus:ring-brand/10"
      />
    </div>
  );
}

// Filter tabs with counts: [{ value, label, count }]
export function FilterTabs({ tabs, value, onChange }) {
  return (
    <div className="scrollbar-none -mx-1 flex gap-1 overflow-x-auto px-1">
      {tabs.map((tab) => (
        <button
          key={tab.value}
          onClick={() => onChange(tab.value)}
          className={`flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium transition ${
            value === tab.value ? 'bg-ink text-white' : 'text-gray-600 hover:bg-white hover:text-ink'
          }`}
        >
          {tab.label}
          {tab.count !== undefined && (
            <span className={`rounded-md px-1.5 text-xs ${value === tab.value ? 'bg-white/20' : 'bg-gray-200/70'}`}>{tab.count}</span>
          )}
        </button>
      ))}
    </div>
  );
}

// Destructive confirmation. `confirmText` (optional) must be typed to enable the button.
export function ConfirmDialog({ open, onClose, onConfirm, title, message, confirmLabel, confirmText, loading, tone = 'danger' }) {
  const { t } = useTranslation();
  const [typed, setTyped] = useState('');
  useEffect(() => { if (!open) setTyped(''); }, [open]);
  const blocked = confirmText && typed !== confirmText;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      footer={(
        <>
          <Button variant="secondary" onClick={onClose}>{t('common.cancel')}</Button>
          <Button variant={tone} onClick={onConfirm} loading={loading} disabled={blocked}>{confirmLabel || t('common.confirm')}</Button>
        </>
      )}
    >
      <div className="flex gap-4">
        {tone === 'danger' && (
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-50 text-red-600"><AlertTriangle className="h-5 w-5" /></span>
        )}
        <div className="flex-1 text-sm text-gray-600">
          <div>{message}</div>
          {confirmText && (
            <div className="mt-4">
              <p className="mb-1.5 text-xs">{t('common.typeToConfirm', { text: confirmText })}</p>
              <input value={typed} onChange={(e) => setTyped(e.target.value)} className="w-full rounded-xl border border-gray-300 px-3 py-2 font-mono text-sm outline-none focus:border-red-400 focus:ring-4 focus:ring-red-100" />
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}

export function EmptyState({ icon: Icon, title, text, action }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      {Icon && <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gray-100 text-gray-400"><Icon className="h-6 w-6" /></span>}
      <p className="mt-4 font-semibold">{title}</p>
      {text && <p className="mt-1 max-w-sm text-sm text-gray-500">{text}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

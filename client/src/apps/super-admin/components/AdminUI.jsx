import { useTranslation } from 'react-i18next';
import { Badge } from '../../../components/ui';

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="font-display text-3xl font-semibold">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-gray-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function StatCard({ icon: Icon, label, value, hint, tone = 'brand', onClick }) {
  const tones = {
    brand: 'bg-brand-light text-brand',
    accent: 'bg-brand-accent-light text-brand-accent',
    amber: 'bg-amber-50 text-amber-700',
    green: 'bg-green-50 text-green-700',
  };
  const Comp = onClick ? 'button' : 'div';
  return (
    <Comp onClick={onClick} className={`rounded-2xl bg-white p-5 text-left shadow-card ${onClick ? 'transition hover:-translate-y-0.5 hover:shadow-float' : ''}`}>
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-gray-500">{label}</p>
        {Icon && <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${tones[tone]}`}><Icon className="h-[18px] w-[18px]" /></span>}
      </div>
      <p className="mt-3 text-3xl font-bold tracking-tight">{value}</p>
      {hint && <p className="mt-1 text-xs text-gray-500">{hint}</p>}
    </Comp>
  );
}

const STATUS_TONE = {
  pending_payment: 'gray',
  pending_review: 'amber',
  active: 'green',
  rejected: 'red',
  suspended: 'red',
};

export function OwnerStatusBadge({ status }) {
  const { t } = useTranslation();
  return <Badge tone={STATUS_TONE[status] || 'gray'} dot>{t(`ownerStatus.${status}`)}</Badge>;
}

export function Initials({ first, last, className = 'h-9 w-9 text-xs' }) {
  return (
    <span className={`inline-flex shrink-0 items-center justify-center rounded-full bg-brand-light font-bold text-brand ${className}`}>
      {`${first?.[0] || ''}${last?.[0] || ''}`.toUpperCase() || '?'}
    </span>
  );
}

export function Panel({ title, action, children, className = '', padded = true }) {
  return (
    <section className={`overflow-hidden rounded-2xl bg-white shadow-card ${className}`}>
      {(title || action) && (
        <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
          <h2 className="font-semibold">{title}</h2>
          {action}
        </div>
      )}
      <div className={padded ? 'p-5' : ''}>{children}</div>
    </section>
  );
}

// Key/value list for detail pages
export function InfoList({ items }) {
  return (
    <dl className="divide-y divide-gray-100 text-sm">
      {items.filter(Boolean).map(([label, value]) => (
        <div key={label} className="flex items-start justify-between gap-4 py-2.5">
          <dt className="text-gray-500">{label}</dt>
          <dd className="text-right font-medium text-ink">{value ?? '—'}</dd>
        </div>
      ))}
    </dl>
  );
}

const CONSENT_TONE = { accepted: 'green', outdated: 'amber', missing: 'red' };

// accepted = current Terms version, outdated = older version, missing = never accepted (e.g. created by admin / legacy)
export function ConsentBadge({ status }) {
  const { t } = useTranslation();
  if (!status) return null;
  return <Badge tone={CONSENT_TONE[status] || 'gray'} dot>{t(`consent.status.${status}`)}</Badge>;
}

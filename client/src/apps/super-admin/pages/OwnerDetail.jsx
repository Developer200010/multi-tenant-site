import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  ArrowLeft, Check, X, Ban, RotateCcw, Pencil, Trash2, ExternalLink, Mail, Phone, Building2, History, StickyNote,
  Star, Eye, EyeOff, Sparkles, Hourglass, Store,
} from 'lucide-react';
import { StorefrontAvatar } from '../../guest/storefront/StorefrontCard';
import { Button, Badge, PageLoader, ConfirmDialog, EmptyState, Textarea, useToast } from '../../../components/ui';
import { adminApi } from '../../../services/catalog';
import { getErrorMessage } from '../../../services/api';
import { formatDate, formatMoney } from '../../../utils/format';
import { OwnerStatusBadge, Initials, Panel, InfoList } from '../components/AdminUI';
import OwnerFormModal from '../components/OwnerFormModal';
import ConsentPanel from '../components/ConsentPanel';
import { formatPhone } from '../../../utils/validation';
import ReasonModal from '../components/ReasonModal';

const dateTime = (d) => (d ? formatDate(d, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—');

export default function OwnerDetail() {
  const { id } = useParams();
  const { t } = useTranslation();
  const toast = useToast();
  const navigate = useNavigate();
  const [o, setO] = useState(null);
  const [error, setError] = useState('');
  const [modal, setModal] = useState(null); // edit | reject | suspend | delete
  const [busy, setBusy] = useState(false);
  const [notes, setNotes] = useState('');

  const load = useCallback(() => adminApi.owner(id).then((d) => { setO(d); setNotes(d.notes || ''); }).catch((err) => setError(getErrorMessage(err))), [id]);
  useEffect(() => { load(); }, [load]);

  const run = async (fn, message) => {
    setBusy(true);
    try {
      const d = await fn();
      if (d) { setO(d); setNotes(d.notes || ''); }
      setModal(null);
      toast(message, 'success');
    } catch (err) {
      toast(getErrorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  const moderate = (propertyId, body, message) => run(async () => { await adminApi.moderateProperty(propertyId, body); return adminApi.owner(id); }, message);

  if (error) return <p className="rounded-xl bg-red-50 p-4 text-red-700">{error}</p>;
  if (!o) return <PageLoader />;

  const sub = o.subscription || {};

  return (
    <div className="mx-auto max-w-7xl animate-fade-up">
      <Link to="/super-admin/owners" className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-gray-500 hover:text-ink">
        <ArrowLeft className="h-4 w-4" /> {t('admin.owners.back')}
      </Link>

      {/* Header */}
      <div className="mb-6 flex flex-col gap-5 rounded-2xl bg-white p-5 shadow-card sm:p-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-4">
          <Initials first={o.owner?.firstName} last={o.owner?.lastName} className="h-14 w-14 text-lg" />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-2xl font-semibold">{o.name}</h1>
              <OwnerStatusBadge status={o.status} />
            </div>
            <p className="mt-0.5 text-sm text-gray-500">{o.owner?.firstName} {o.owner?.lastName} · {o.owner?.email}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {o.status === 'pending_review' && (
            <>
              <Button onClick={() => run(() => adminApi.approveOwner(id), t('admin.owners.approvedToast'))} loading={busy && !modal} className="bg-green-600 hover:bg-green-700">
                <Check className="h-4 w-4" /> {t('admin.approve')}
              </Button>
              <Button variant="secondary" onClick={() => setModal('reject')} className="text-red-600"><X className="h-4 w-4" /> {t('admin.reject')}</Button>
            </>
          )}
          {o.status === 'rejected' && (
            <Button onClick={() => run(() => adminApi.approveOwner(id), t('admin.owners.approvedToast'))} variant="secondary"><Check className="h-4 w-4" /> {t('admin.approveAnyway')}</Button>
          )}
          {o.status === 'active' && <Button variant="secondary" onClick={() => setModal('suspend')}><Ban className="h-4 w-4" /> {t('admin.suspend')}</Button>}
          {o.status === 'suspended' && (
            <Button variant="secondary" onClick={() => run(() => adminApi.reactivateOwner(id), t('admin.owners.reactivatedToast'))}><RotateCcw className="h-4 w-4" /> {t('admin.reactivate')}</Button>
          )}
          <Button variant="secondary" onClick={() => setModal('edit')}><Pencil className="h-4 w-4" /> {t('common.edit')}</Button>
          <Button variant="ghost" onClick={() => setModal('delete')} className="text-red-600 hover:bg-red-50"><Trash2 className="h-4 w-4" /></Button>
        </div>
      </div>

      {o.status === 'pending_review' && (
        <div className="mb-6 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <Hourglass className="mt-0.5 h-5 w-5 shrink-0" />
          <p>{t('admin.owners.reviewBanner', { date: dateTime(o.review?.submittedAt) })}</p>
        </div>
      )}
      {['rejected', 'suspended'].includes(o.status) && o.review?.reason && (
        <div className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
          <p className="font-semibold">{t(`ownerStatus.${o.status}`)} · {dateTime(o.review?.reviewedAt)}{o.reviewer ? ` · ${o.reviewer.email}` : ''}</p>
          <p className="mt-1">{o.review.reason}</p>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {/* Storefronts */}
          <Panel padded={false} title={t('sf.admin.ownerStorefronts', { count: o.storefronts?.length || 0 })}>
            {!o.storefronts?.length ? <EmptyState icon={Store} title={t('sf.admin.noneForOwner')} /> : (
              <ul className="grid gap-4 p-5 sm:grid-cols-2">
                {o.storefronts.map((sf) => (
                  <li key={sf.id}>
                    <Link to={`/super-admin/storefronts/${sf.id}`} className="group block overflow-hidden rounded-2xl border border-gray-200 transition hover:shadow-card">
                      <div className="aspect-[16/6] bg-gray-100">{sf.cover && <img src={sf.cover} alt="" className="h-full w-full object-cover" />}</div>
                      <div className="flex items-center gap-3 p-3">
                        <StorefrontAvatar sf={sf} className="-mt-8 h-12 w-12 text-sm" ring="ring-[3px] ring-white" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-semibold group-hover:underline">{sf.name}</p>
                          <p className="truncate text-xs text-gray-500">/s/{sf.slug} · {t('sf.card.stays', { count: sf.properties })}</p>
                        </div>
                        {sf.adminHidden ? <Badge tone="red">{t('admin.properties.hidden')}</Badge> : sf.status === 'published' ? <Badge tone="green" dot>{t('sf.status.published')}</Badge> : <Badge>{t('sf.status.draft')}</Badge>}
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          {/* Properties */}
          <Panel padded={false} title={t('admin.owners.detail.propertiesTitle', { count: o.properties.length })}>
            {o.properties.length === 0 ? <EmptyState icon={Building2} title={t('admin.owners.detail.noProperty')} text={t('admin.owners.detail.noPropertyText')} /> : (
              <ul className="divide-y divide-gray-100">
                {o.properties.map((pd) => (
                  <li key={pd.id} className="flex flex-col gap-4 p-5 sm:flex-row">
                    {pd.photos[0]
                      ? <img src={pd.photos[0]} alt="" className="h-24 w-full shrink-0 rounded-xl object-cover sm:w-36" />
                      : <span className="flex h-24 w-full shrink-0 items-center justify-center rounded-xl bg-gray-100 sm:w-36"><Building2 className="h-6 w-6 text-gray-300" /></span>}
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-semibold">{pd.name}</h3>
                        {pd.status === 'published' ? <Badge tone="green" dot>{t('property.status.published')}</Badge> : <Badge dot>{t(pd.setupComplete ? 'property.status.draft' : 'properties.status.setup')}</Badge>}
                        {pd.adminHidden && <Badge tone="red">{t('admin.properties.hidden')}</Badge>}
                        {pd.featured && <Badge tone="amber">{t('admin.properties.featured')}</Badge>}
                      </div>
                      <p className="mt-0.5 text-xs text-gray-500">/p/{pd.slug}{pd.address?.city ? ` · ${pd.address.city}` : ''}
                        {pd.storefrontId && o.storefronts?.find((x) => String(x.id) === String(pd.storefrontId)) && (
                          <> · <Link to={`/super-admin/storefronts/${pd.storefrontId}`} className="font-medium text-brand hover:underline">{o.storefronts.find((x) => String(x.id) === String(pd.storefrontId)).name}</Link></>
                        )}
                      </p>
                      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-gray-600">
                        <span>{t('admin.owners.detail.photos')}: <b className="text-ink">{pd.photoCount}</b></span>
                        <span>{t('admin.owners.detail.rooms')}: <b className="text-ink">{t('properties.unitsN', { count: pd.units })} · {t('properties.typesN', { count: pd.rooms })}</b></span>
                        <span>{t('admin.owners.detail.priceFrom')}: <b className="text-ink">{pd.priceFrom ? formatMoney(pd.priceFrom) : '—'}</b></span>
                        {pd.starRating ? <span className="inline-flex items-center gap-1">{pd.starRating} <Star className="h-3.5 w-3.5 fill-sun text-sun" /></span> : null}
                      </div>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <Button as="a" href={`/p/${pd.slug}`} target="_blank" rel="noreferrer" size="sm" variant="secondary"><ExternalLink className="h-4 w-4" /> {t('admin.owners.detail.openPage')}</Button>
                        <Button size="sm" variant="secondary" loading={busy} onClick={() => moderate(pd.id, { adminHidden: !pd.adminHidden }, t(pd.adminHidden ? 'admin.properties.unhiddenToast' : 'admin.properties.hiddenToast'))}>
                          {pd.adminHidden ? <><Eye className="h-4 w-4" /> {t('admin.properties.unhide')}</> : <><EyeOff className="h-4 w-4" /> {t('admin.properties.hide')}</>}
                        </Button>
                        <Button size="sm" variant="secondary" loading={busy} onClick={() => moderate(pd.id, { featured: !pd.featured }, t('admin.properties.featureToast'))}>
                          <Sparkles className={`h-4 w-4 ${pd.featured ? 'text-brand-accent' : ''}`} /> {t(pd.featured ? 'admin.properties.unfeature' : 'admin.properties.feature')}
                        </Button>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          {/* Payments */}
          <Panel padded={false} title={t('admin.owners.detail.payments')}>
            {o.payments.length === 0 ? <EmptyState title={t('admin.payments.empty')} /> : (
              <div className="relative overflow-x-auto">
                <table className="min-w-full text-sm">
                  <thead className="bg-gray-50/60 text-left text-xs uppercase tracking-wide text-gray-500">
                    <tr><th className="px-5 py-2.5">{t('admin.payments.date')}</th><th className="px-5 py-2.5">{t('checkout.plan')}</th><th className="px-5 py-2.5">{t('admin.payments.card')}</th><th className="px-5 py-2.5">{t('admin.payments.status')}</th><th className="px-5 py-2.5 text-right">{t('admin.payments.amount')}</th></tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {o.payments.map((p) => (
                      <tr key={p._id}>
                        <td className="whitespace-nowrap px-5 py-3">{dateTime(p.createdAt)}</td>
                        <td className="px-5 py-3">{t(`plans.items.${p.plan}.name`)} · {t(`plans.${p.billingCycle}`)}</td>
                        <td className="px-5 py-3 font-mono text-xs uppercase">{p.card?.brand} •••• {p.card?.last4}</td>
                        <td className="px-5 py-3"><Badge tone={p.status === 'succeeded' ? 'green' : p.status === 'refunded' ? 'blue' : 'red'}>{t(`paymentStatus.${p.status}`)}</Badge></td>
                        <td className="px-5 py-3 text-right font-semibold">{formatMoney(p.amount, p.currency, { decimals: 2 })}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>

          {/* Activity */}
          <Panel title={t('admin.owners.detail.activity')}>
            {o.activity.length === 0 ? <p className="text-sm text-gray-500">{t('admin.owners.detail.noActivity')}</p> : (
              <ol className="relative space-y-4 border-l-2 border-gray-100 pl-5">
                {o.activity.map((a) => (
                  <li key={a._id} className="relative">
                    <span className="absolute -left-[27px] top-1 flex h-4 w-4 items-center justify-center rounded-full bg-white ring-2 ring-brand"><History className="h-2.5 w-2.5 text-brand" /></span>
                    <p className="text-sm font-medium">{t(`audit.${a.action}`, { defaultValue: a.action })}</p>
                    <p className="text-xs text-gray-500">{dateTime(a.createdAt)} · {a.actorEmail || '—'}</p>
                    {a.meta?.reason && <p className="mt-1 text-xs text-gray-600">“{a.meta.reason}”</p>}
                    {a.meta?.changed && <p className="mt-1 text-xs text-gray-600">{a.meta.changed.join(', ')}</p>}
                  </li>
                ))}
              </ol>
            )}
          </Panel>
        </div>

        <div className="space-y-6">
          <Panel title={t('admin.owners.detail.account')}>
            <InfoList items={[
              [t('auth.email'), <a href={`mailto:${o.owner?.email}`} className="inline-flex items-center gap-1.5 text-brand hover:underline"><Mail className="h-3.5 w-3.5" />{o.owner?.email}</a>],
              [t('auth.phone'), o.owner?.phone ? <span className="inline-flex items-center gap-1.5"><Phone className="h-3.5 w-3.5" />{formatPhone(o.owner.phone)}</span> : '—'],
              [t('admin.owners.detail.joined'), dateTime(o.createdAt)],
              [t('admin.owners.detail.lastLogin'), dateTime(o.owner?.lastLoginAt)],
            ]} />
          </Panel>

          <ConsentPanel consent={o.consent} />

          <Panel title={t('admin.owners.detail.subscription')}>
            <InfoList items={[
              [t('checkout.plan'), sub.plan ? t(`plans.items.${sub.plan}.name`) : '—'],
              [t('admin.owners.form.cycle'), sub.billingCycle ? t(`plans.${sub.billingCycle}`) : '—'],
              [t('admin.owners.detail.subStatus'), <Badge tone={sub.status === 'active' ? 'green' : 'gray'}>{t(`subStatus.${sub.status || 'none'}`)}</Badge>],
              [t('checkout.success.renews'), sub.currentPeriodEnd ? formatDate(sub.currentPeriodEnd) : '—'],
              sub.complimentary && [t('admin.owners.detail.billing'), <Badge tone="accent">{t('admin.owners.complimentary')}</Badge>],
            ]} />
          </Panel>

          <Panel title={<span className="inline-flex items-center gap-2"><StickyNote className="h-4 w-4" />{t('admin.owners.form.notes')}</span>}>
            <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={4} maxLength={2000} placeholder={t('admin.owners.detail.notesPh')} hint={t('admin.owners.form.notesHint')} />
            <Button size="sm" className="mt-3" disabled={notes === (o.notes || '')} loading={busy}
              onClick={() => run(() => adminApi.updateOwner(id, { notes }), t('admin.owners.notesSaved'))}>{t('common.save')}</Button>
          </Panel>
        </div>
      </div>

      <OwnerFormModal open={modal === 'edit'} owner={o} onClose={() => setModal(null)} onSaved={(d) => { setO(d); setNotes(d.notes || ''); setModal(null); }} />
      <ReasonModal
        open={modal === 'reject'} onClose={() => setModal(null)} loading={busy}
        title={t('admin.owners.rejectTitle')} text={t('admin.owners.rejectText')} confirmLabel={t('admin.reject')}
        presets={t('admin.owners.rejectPresets', { returnObjects: true })}
        onConfirm={(reason) => run(() => adminApi.rejectOwner(id, reason), t('admin.owners.rejectedToast'))}
      />
      <ReasonModal
        open={modal === 'suspend'} onClose={() => setModal(null)} loading={busy}
        title={t('admin.owners.suspendTitle')} text={t('admin.owners.suspendText')} confirmLabel={t('admin.suspend')}
        onConfirm={(reason) => run(() => adminApi.suspendOwner(id, reason), t('admin.owners.suspendedToast'))}
      />
      <ConfirmDialog
        open={modal === 'delete'} onClose={() => setModal(null)} loading={busy}
        title={t('admin.owners.deleteTitle')} message={t('admin.owners.deleteText', { name: o.name })}
        confirmText="DELETE" confirmLabel={t('admin.owners.deleteConfirm')}
        onConfirm={async () => {
          setBusy(true);
          try {
            await adminApi.deleteOwner(id);
            toast(t('admin.owners.deletedToast'), 'success');
            navigate('/super-admin/owners', { replace: true });
          } catch (err) {
            toast(getErrorMessage(err), 'error');
            setBusy(false);
          }
        }}
      />
    </div>
  );
}

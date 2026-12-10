import { useTranslation } from 'react-i18next';
import { FileCheck2, Eye, ShieldAlert, Globe, Monitor } from 'lucide-react';
import { formatDate } from '../../../utils/format';
import { Panel, InfoList, ConsentBadge } from './AdminUI';

const dt = { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' };

// Legal consent of one user: acceptance stamp + Terms/Privacy page views + event timeline.
export default function ConsentPanel({ consent, framed = true }) {
  const { t } = useTranslation();
  if (!consent) return null;
  const status = !consent.termsVersion ? 'missing' : consent.upToDate ? 'accepted' : 'outdated';

  const body = (
    <>
      <div className={`mb-4 flex items-start gap-3 rounded-xl p-3 text-sm
        ${status === 'accepted' ? 'bg-green-50 text-green-800' : status === 'outdated' ? 'bg-amber-50 text-amber-800' : 'bg-red-50 text-red-800'}`}>
        {status === 'missing' ? <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" /> : <FileCheck2 className="mt-0.5 h-4 w-4 shrink-0" />}
        <p>
          {status === 'missing' ? t('consent.missingText')
            : t(status === 'accepted' ? 'consent.acceptedText' : 'consent.outdatedText', {
              version: consent.termsVersion, current: consent.currentTermsVersion, date: formatDate(consent.termsAcceptedAt, dt),
            })}
        </p>
      </div>
      <InfoList items={[
        [t('consent.terms'), consent.termsVersion ? `v${consent.termsVersion} · ${formatDate(consent.termsAcceptedAt, dt)}` : '—'],
        [t('consent.privacy'), consent.privacyVersion ? `v${consent.privacyVersion} · ${formatDate(consent.privacyAcceptedAt, dt)}` : '—'],
        [t('consent.termsViews'), <span className="inline-flex items-center gap-1.5"><Eye className="h-3.5 w-3.5 text-gray-400" />{consent.termsViews}</span>],
        [t('consent.privacyViews'), <span className="inline-flex items-center gap-1.5"><Eye className="h-3.5 w-3.5 text-gray-400" />{consent.privacyViews}</span>],
        [t('consent.lastViewed'), consent.lastViewedAt ? formatDate(consent.lastViewedAt, dt) : t('consent.neverViewed')],
        consent.ip && [t('consent.ip'), <span className="inline-flex items-center gap-1.5 font-mono text-xs"><Globe className="h-3.5 w-3.5 text-gray-400" />{consent.ip}</span>],
        consent.userAgent && [t('consent.device'), <span className="inline-flex max-w-[220px] items-center gap-1.5 truncate text-xs" title={consent.userAgent}><Monitor className="h-3.5 w-3.5 shrink-0 text-gray-400" />{consent.userAgent}</span>],
      ]} />
      {consent.events?.length > 0 && (
        <div className="mt-4">
          <p className="mb-2 text-xs font-bold uppercase tracking-wider text-gray-500">{t('consent.timeline')}</p>
          <ol className="space-y-2">
            {consent.events.slice(0, 8).map((e) => (
              <li key={e._id} className="flex items-center gap-2.5 text-xs">
                <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${e.type === 'accept' ? 'bg-green-50 text-green-700' : 'bg-brand-light text-brand'}`}>
                  {e.type === 'accept' ? <FileCheck2 className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                </span>
                <span className="flex-1 text-gray-700">
                  {t(`consent.event.${e.type}`, { doc: t(`consent.${e.doc}`) })}
                  {e.source && <span className="text-gray-400"> · {t(`consent.source.${e.source}`, { defaultValue: e.source })}</span>}
                </span>
                <span className="text-gray-400">{formatDate(e.createdAt, dt)}</span>
              </li>
            ))}
          </ol>
        </div>
      )}
    </>
  );

  if (!framed) return body;
  return <Panel title={t('consent.title')} action={<ConsentBadge status={status} />}>{body}</Panel>;
}

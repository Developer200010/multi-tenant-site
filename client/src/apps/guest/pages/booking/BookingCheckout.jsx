import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Lock, ShieldCheck, Check, BedDouble, Users, Info, CreditCard, Building2, Loader2 } from 'lucide-react';
import { Button, Input, Select, Textarea, PageLoader } from '../../../../components/ui';
import { StayDates, PropertyThumb } from '../../../../components/booking/StaySummary';
import { publicApi, accountApi } from '../../../../services/catalog';
import { getErrorMessage, getFieldErrors } from '../../../../services/api';
import { useAuth } from '../../../../store/AuthContext';
import { formatMoney, nightsBetween, todayIso, addDaysIso } from '../../../../utils/format';

function Step({ n, title, children }) {
  return (
    <section className="rounded-3xl border border-gray-200 bg-white p-5 sm:p-7">
      <h2 className="mb-5 flex items-center gap-3 text-lg font-semibold">
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand text-sm font-bold text-white">{n}</span>{title}
      </h2>
      {children}
    </section>
  );
}

// Arrival time options inside the property's check-in window
function arrivalSlots(from = '15:00', until = '20:00') {
  const toMin = (s) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3, 5));
  const out = [];
  for (let m = toMin(from); m <= Math.max(toMin(until), toMin(from)); m += 30) out.push(`${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`);
  return out;
}

export default function BookingCheckout() {
  const { slug } = useParams();
  const [params, setParams] = useSearchParams();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [detail, setDetail] = useState(null);
  const [notFound, setNotFound] = useState(false);
  const [quote, setQuote] = useState(null);
  const [quoting, setQuoting] = useState(false);
  const [quoteError, setQuoteError] = useState('');
  const [quoteKey, setQuoteKey] = useState(0); // bump to re-check availability
  const [guest, setGuest] = useState({ firstName: user.firstName, lastName: user.lastName, phone: user.phone || '', arrivalTime: '', specialRequests: '' });
  const [accept, setAccept] = useState(false);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const checkIn = params.get('checkIn') || '';
  const checkOut = params.get('checkOut') || '';
  const adults = Math.max(1, Number(params.get('adults')) || 2);
  const children = Math.max(0, Number(params.get('children')) || 0);
  const roomId = params.get('room') || '';
  const nights = nightsBetween(checkIn, checkOut);
  const setParam = (patch) => setParams((p) => { const n = new URLSearchParams(p); Object.entries(patch).forEach(([k, v]) => n.set(k, String(v))); return n; }, { replace: true });

  useEffect(() => {
    publicApi.property(slug).then(setDetail).catch(() => setNotFound(true));
  }, [slug]);

  // Server-side availability & price for the chosen stay (re-checked on every change)
  useEffect(() => {
    if (!checkIn || !checkOut || nights < 1) { setQuote(null); return undefined; }
    let alive = true;
    setQuoting(true);
    setQuoteError('');
    publicApi.availability(slug, { checkIn, checkOut, adults, children })
      .then((q) => { if (alive) setQuote(q); })
      .catch((err) => { if (alive) { setQuote(null); setQuoteError(getErrorMessage(err)); } })
      .finally(() => alive && setQuoting(false));
    return () => { alive = false; };
  }, [slug, checkIn, checkOut, adults, children, nights, quoteKey]);

  const room = useMemo(() => quote?.rooms.find((r) => r.id === roomId), [quote, roomId]);
  const slots = useMemo(() => arrivalSlots(detail?.property.checkIn?.from, detail?.property.checkIn?.until), [detail]);

  if (notFound) {
    return (
      <div className="mx-auto max-w-xl px-4 py-24 text-center">
        <Building2 className="mx-auto h-10 w-10 text-gray-300" />
        <h1 className="mt-4 font-display text-2xl font-semibold">{t('book.notBookable')}</h1>
        <Link to="/search" className="mt-6 inline-block rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-white">{t('propertyPage.browse')}</Link>
      </div>
    );
  }
  if (!detail) return <PageLoader />;
  const { property: p } = detail;
  const online = quote ? quote.booking.paymentMode === 'online' : p.booking?.paymentMode === 'online';
  const instant = quote ? quote.booking.instantBook : p.booking?.instantBook !== false;
  const totalGuests = adults + children;
  const canSubmit = room && room.available > 0 && room.fits && accept && !submitting;
  const ctaKey = online ? 'book.confirmPay' : instant ? 'book.confirmBooking' : 'book.sendRequest';

  const submit = async (e) => {
    e.preventDefault();
    setErrors({});
    setSubmitting(true);
    try {
      const res = await accountApi.create({
        propertySlug: slug, roomId, checkIn, checkOut, adults, children, acceptPolicy: accept,
        guest: { firstName: guest.firstName, lastName: guest.lastName, phone: guest.phone || undefined, arrivalTime: guest.arrivalTime || undefined, specialRequests: guest.specialRequests || undefined },
      });
      if (res.checkoutUrl) window.location.assign(res.checkoutUrl);
      else navigate(`/book/confirmation/${res.booking.reference}`, { replace: true });
    } catch (err) {
      const fields = getFieldErrors(err);
      setErrors({ ...fields, _: getErrorMessage(err) });
      if (fields.code === 'UNAVAILABLE') setQuoteKey((k) => k + 1); // show what is still free
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 pb-20 pt-6 sm:px-6 lg:px-8">
      <Link to={`/p/${slug}`} className="mb-5 inline-flex items-center gap-1.5 text-sm font-medium text-gray-500 hover:text-ink"><ArrowLeft className="h-4 w-4" /> {p.name}</Link>
      <h1 className="font-display text-3xl font-semibold sm:text-4xl">{t(instant ? 'book.title' : 'book.titleRequest')}</h1>

      <form onSubmit={submit} className="mt-8 grid gap-8 lg:grid-cols-[1fr_380px]" noValidate>
        <div className="min-w-0 space-y-6">
          <Step n={1} title={t('book.stepStay')}>
            <div className="grid gap-4 sm:grid-cols-4">
              <Input type="date" label={t('bk.checkIn')} value={checkIn} min={todayIso()} error={errors.checkIn}
                onChange={(e) => setParam({ checkIn: e.target.value, ...(checkOut <= e.target.value && { checkOut: addDaysIso(e.target.value, 1) }) })} />
              <Input type="date" label={t('bk.checkOut')} value={checkOut} min={checkIn ? addDaysIso(checkIn, 1) : todayIso()} error={errors.checkOut}
                onChange={(e) => setParam({ checkOut: e.target.value })} />
              <Select label={t('bk.adults')} value={adults} onChange={(e) => setParam({ adults: e.target.value })}
                options={Array.from({ length: Math.max(p.maxGuests, 1) }, (_, i) => ({ value: i + 1, label: String(i + 1) }))} />
              <Select label={t('bk.children')} value={children} onChange={(e) => setParam({ children: e.target.value })}
                options={Array.from({ length: Math.max(p.maxGuests, 1) }, (_, i) => ({ value: i, label: String(i) }))} />
            </div>

            <h3 className="mb-3 mt-6 text-sm font-semibold">{t('book.chooseRoom')}</h3>
            {quoteError && <p className="mb-3 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{quoteError}</p>}
            {!quote && !quoting && !quoteError && <p className="rounded-xl bg-sand px-4 py-3 text-sm text-gray-600">{t('book.chooseDates')}</p>}
            {quoting && !quote && <div className="py-6 text-center text-brand"><Loader2 className="mx-auto h-6 w-6 animate-spin" /></div>}
            {quote && (
              <ul className={`space-y-3 ${quoting ? 'opacity-60' : ''}`}>
                {quote.rooms.map((r) => {
                  const disabled = r.available < 1 || !r.fits;
                  const active = r.id === roomId;
                  return (
                    <li key={r.id}>
                      <label className={`flex cursor-pointer items-center gap-4 rounded-2xl border-2 p-4 transition ${active ? 'border-brand bg-brand-light/40' : 'border-gray-200 hover:border-gray-400'} ${disabled ? 'cursor-not-allowed opacity-50' : ''}`}>
                        <input type="radio" name="room" className="sr-only" checked={active} disabled={disabled} onChange={() => setParam({ room: r.id })} />
                        <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${active ? 'border-brand bg-brand text-white' : 'border-gray-300'}`}>{active && <Check className="h-3 w-3" strokeWidth={3} />}</span>
                        <span className="min-w-0 flex-1">
                          <span className="block font-semibold">{r.name}</span>
                          <span className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-gray-500">
                            <span className="inline-flex items-center gap-1"><Users className="h-3.5 w-3.5" />{t('rooms.guestsN', { count: r.maxGuests })}</span>
                            <span className="inline-flex items-center gap-1"><BedDouble className="h-3.5 w-3.5" />{r.available < 1 ? <span className="font-semibold text-red-600">{t('book.soldOut')}</span> : !r.fits ? <span className="text-amber-700">{t('book.tooManyGuests')}</span> : r.available <= 2 ? <span className="font-semibold text-brand-accent">{t('book.onlyLeft', { count: r.available })}</span> : t('book.available')}</span>
                          </span>
                        </span>
                        <span className="text-right">
                          <span className="block font-bold">{formatMoney(r.total, 'eur', { decimals: 2 })}</span>
                          <span className="block text-xs text-gray-500">{formatMoney(r.nightlyRate)} × {t('bk.nights', { count: quote.nights })}</span>
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            )}
            {errors.roomId && <p className="mt-2 text-xs text-red-600">{errors.roomId}</p>}
          </Step>

          <Step n={2} title={t('book.stepGuest')}>
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label={t('auth.firstName')} autoComplete="given-name" value={guest.firstName} onChange={(e) => setGuest((g) => ({ ...g, firstName: e.target.value }))} error={errors['guest.firstName']} required />
              <Input label={t('auth.lastName')} autoComplete="family-name" value={guest.lastName} onChange={(e) => setGuest((g) => ({ ...g, lastName: e.target.value }))} error={errors['guest.lastName']} required />
              <Input label={t('auth.email')} value={user.email} disabled hint={t('book.emailHint')} />
              <Input label={t('bk.phone')} type="tel" autoComplete="tel" value={guest.phone} onChange={(e) => setGuest((g) => ({ ...g, phone: e.target.value }))} error={errors['guest.phone']} placeholder="+39 333 123 4567" />
              <Select label={t('bk.arrivalTime')} value={guest.arrivalTime} onChange={(e) => setGuest((g) => ({ ...g, arrivalTime: e.target.value }))} placeholder={t('book.arrivalUnknown')}
                options={slots.map((s) => ({ value: s, label: s }))} hint={t('bk.fromTime', { from: p.checkIn?.from, until: p.checkIn?.until })} />
            </div>
            <Textarea className="mt-4" label={t('bk.specialRequests')} rows={3} maxLength={1000} value={guest.specialRequests}
              onChange={(e) => setGuest((g) => ({ ...g, specialRequests: e.target.value }))} placeholder={t('book.requestsPh')} />
          </Step>

          <Step n={3} title={t('book.stepReview')}>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl bg-sand p-4 text-sm">
                <p className="flex items-center gap-2 font-semibold"><ShieldCheck className="h-4 w-4 text-brand" />{t(`cancellation.${p.policies?.cancellation || 'moderate'}.name`)}</p>
                <p className="mt-1 text-gray-600">{t(`cancellation.${p.policies?.cancellation || 'moderate'}.text`)}</p>
              </div>
              <div className="rounded-2xl bg-sand p-4 text-sm">
                <p className="flex items-center gap-2 font-semibold">{online ? <CreditCard className="h-4 w-4 text-brand" /> : <Building2 className="h-4 w-4 text-brand" />}{t(online ? 'book.payOnline' : 'book.payAtProperty')}</p>
                <p className="mt-1 text-gray-600">{t(online ? (instant ? 'book.payOnlineText' : 'book.payOnlineRequestText') : (instant ? 'book.payAtPropertyText' : 'book.payAtPropertyRequestText'))}</p>
              </div>
            </div>
            {p.houseRules && (
              <details className="mt-3 rounded-2xl border border-gray-200 p-4 text-sm">
                <summary className="cursor-pointer font-semibold">{t('property.policies.houseRules')}</summary>
                <p className="mt-2 whitespace-pre-line text-gray-600">{p.houseRules}</p>
              </details>
            )}
            <label className="mt-5 flex items-start gap-3 text-sm">
              <input type="checkbox" checked={accept} onChange={(e) => setAccept(e.target.checked)} className="mt-0.5 h-4 w-4 accent-brand" />
              <span className="text-gray-700">{t('book.accept')} <Link to="/terms" target="_blank" className="font-semibold text-brand hover:underline">{t('book.terms')}</Link></span>
            </label>
            {errors.acceptPolicy && <p className="mt-1 text-xs text-red-600">{errors.acceptPolicy}</p>}
            {errors._ && <div role="alert" className="mt-5 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{errors._}</div>}
            <Button type="submit" variant="accent" size="lg" className="mt-6 w-full" loading={submitting} disabled={!canSubmit}>
              {online && <Lock className="h-4 w-4" />} {t(ctaKey, { amount: room ? formatMoney(room.total, 'eur', { decimals: 2 }) : '' })}
            </Button>
            {!room && quote && <p className="mt-2 text-center text-xs text-gray-500">{t('book.pickRoomFirst')}</p>}
            {online && <p className="mt-2 text-center text-xs text-gray-500">{t('book.stripeNote')}</p>}
          </Step>
        </div>

        <aside className="lg:sticky lg:top-24 lg:h-fit">
          <div className="rounded-3xl border border-gray-200 bg-white p-6 shadow-float">
            <div className="flex gap-4">
              <PropertyThumb property={{ cover: p.photos?.[0]?.url }} className="h-20 w-24" />
              <div className="min-w-0">
                <p className="font-semibold leading-snug">{p.name}</p>
                <p className="text-sm text-gray-500">{[p.city, p.region].filter(Boolean).join(', ')}</p>
                {room && <p className="mt-1 text-xs font-medium text-brand">{room.name}</p>}
              </div>
            </div>
            {nights > 0 && <div className="mt-5"><StayDates booking={{ checkIn, checkOut }} property={p} /></div>}
            <p className="mt-4 flex items-center gap-1.5 text-sm text-gray-600"><Users className="h-4 w-4" /> {t('bk.guestsBreakdown', { adults, children, count: totalGuests })}</p>
            {room && quote ? (
              <dl className="mt-5 space-y-2 border-t border-gray-100 pt-4 text-sm">
                <div className="flex justify-between"><dt className="text-gray-600">{formatMoney(room.nightlyRate)} × {t('bk.nights', { count: quote.nights })}</dt><dd>{formatMoney(room.total, 'eur', { decimals: 2 })}</dd></div>
                <div className="flex justify-between"><dt className="text-gray-600">{t('propertyPage.bookingFee')}</dt><dd className="font-semibold text-green-700">{formatMoney(0)}</dd></div>
                <div className="flex justify-between border-t border-gray-100 pt-3 text-base font-bold"><dt>{t('bk.total')}</dt><dd>{formatMoney(room.total, 'eur', { decimals: 2 })}</dd></div>
                <p className="text-xs text-gray-500">{t(online ? 'book.dueNow' : 'book.dueAtProperty')}</p>
              </dl>
            ) : <p className="mt-5 flex items-start gap-2 rounded-xl bg-sand p-3 text-xs text-gray-600"><Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />{t('book.summaryHint')}</p>}
          </div>
        </aside>
      </form>
    </div>
  );
}

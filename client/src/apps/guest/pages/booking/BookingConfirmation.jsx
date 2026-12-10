import { useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CircleCheckBig, Hourglass, CreditCard, CircleX, ArrowRight, Loader2 } from 'lucide-react';
import { PageLoader } from '../../../../components/ui';
import GuestBookingView from '../../account/GuestBookingView';
import { accountApi } from '../../../../services/catalog';
import { getErrorMessage } from '../../../../services/api';

// Shown right after booking. After Stripe, the server re-checks the session with Stripe (polling briefly
// in case the payment is still being processed) — the redirect itself is never taken as proof of payment.
export default function BookingConfirmation() {
  const { reference } = useParams();
  const [params] = useSearchParams();
  const sessionId = params.get('session_id');
  const returnedUnpaid = params.get('canceled') === '1';
  const { t } = useTranslation();
  const [booking, setBooking] = useState(null);
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(!!sessionId);
  const tries = useRef(0);

  useEffect(() => {
    let timer;
    const load = async () => {
      try {
        const { booking: b } = sessionId ? await accountApi.sync(reference, sessionId) : await accountApi.booking(reference);
        setBooking(b);
        if (sessionId && b.paymentStatus === 'pending' && b.status === 'pending' && tries.current < 6) {
          tries.current += 1;
          timer = setTimeout(load, 2000);
        } else setChecking(false);
      } catch (err) { setError(getErrorMessage(err)); setChecking(false); }
    };
    load();
    return () => clearTimeout(timer);
  }, [reference, sessionId]);

  if (error) return <p className="mx-auto my-16 max-w-xl rounded-xl bg-red-50 p-4 text-center text-red-700">{error}</p>;
  if (!booking) return <PageLoader />;

  const b = booking;
  let hero;
  if (checking) hero = { icon: Loader2, tone: 'bg-brand-light text-brand', spin: true, title: t('confirm.checking'), text: t('confirm.checkingText') };
  else if (b.status === 'confirmed') hero = { icon: CircleCheckBig, tone: 'bg-green-50 text-green-600', title: t('confirm.confirmed'), text: t('confirm.confirmedText', { email: b.guest.email }) };
  else if (b.status === 'pending' && b.paymentStatus === 'pending') hero = { icon: CreditCard, tone: 'bg-amber-50 text-amber-600', title: t(returnedUnpaid ? 'confirm.unpaid' : 'confirm.awaitingPayment'), text: t('confirm.unpaidText') };
  else if (b.status === 'pending') hero = { icon: Hourglass, tone: 'bg-amber-50 text-amber-600', title: t('confirm.requested'), text: t('confirm.requestedText', { name: b.property.name }) };
  else hero = { icon: CircleX, tone: 'bg-gray-100 text-gray-500', title: t(`confirm.${b.status}`, { defaultValue: t(`bookingStatus.${b.status}`) }), text: t('confirm.inactiveText') };
  const Icon = hero.icon;

  return (
    <div className="mx-auto max-w-6xl px-4 pb-20 pt-8 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-col items-start gap-5 rounded-3xl bg-white sm:flex-row sm:items-center">
        <span className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-full ${hero.tone}`}><Icon className={`h-9 w-9 ${hero.spin ? 'animate-spin' : ''}`} /></span>
        <div className="flex-1">
          <h1 className="font-display text-3xl font-semibold">{hero.title}</h1>
          <p className="mt-1 text-gray-600">{hero.text}</p>
        </div>
        <Link to="/account/bookings" className="inline-flex items-center gap-2 rounded-xl border border-ink px-4 py-2.5 text-sm font-semibold hover:bg-ink hover:text-white">
          {t('confirm.allTrips')} <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
      <GuestBookingView booking={b} onChange={setBooking} />
    </div>
  );
}

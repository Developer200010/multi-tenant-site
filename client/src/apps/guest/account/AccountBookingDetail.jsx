import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft } from 'lucide-react';
import { PageLoader } from '../../../components/ui';
import GuestBookingView from './GuestBookingView';
import { accountApi } from '../../../services/catalog';
import { getErrorMessage } from '../../../services/api';

export default function AccountBookingDetail() {
  const { reference } = useParams();
  const { t } = useTranslation();
  const [booking, setBooking] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    accountApi.booking(reference).then((d) => setBooking(d.booking)).catch((err) => setError(getErrorMessage(err)));
  }, [reference]);

  return (
    <div className="animate-fade-up">
      <Link to="/account/bookings" className="mb-5 hidden items-center gap-1.5 text-sm md:inline-flex font-medium text-gray-500 hover:text-ink"><ArrowLeft className="h-4 w-4" /> {t('account.trips')}</Link>
      {error ? <p className="rounded-xl bg-red-50 p-4 text-red-700">{error}</p> : !booking ? <PageLoader /> : <GuestBookingView booking={booking} onChange={setBooking} />}
    </div>
  );
}

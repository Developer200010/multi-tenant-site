import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft } from 'lucide-react';
import { PageLoader } from '../../../../components/ui';
import BookingManager from '../../../../components/booking/BookingManager';
import { ownerBookingsApi } from '../../../../services/catalog';
import { getErrorMessage } from '../../../../services/api';

const api = { update: ownerBookingsApi.update, action: ownerBookingsApi.action, rooms: ownerBookingsApi.rooms };

export default function OwnerBookingDetail() {
  const { id } = useParams();
  const { t } = useTranslation();
  const [booking, setBooking] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    setBooking(null);
    ownerBookingsApi.get(id).then((d) => setBooking(d.booking)).catch((err) => setError(getErrorMessage(err)));
  }, [id]);

  return (
    <div className="mx-auto max-w-6xl animate-fade-up">
      <Link to="/owner/bookings" className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-gray-500 hover:text-ink"><ArrowLeft className="h-4 w-4" /> {t('hostBookings.back')}</Link>
      {error ? <p className="rounded-xl bg-red-50 p-4 text-red-700">{error}</p>
        : !booking ? <PageLoader />
        : (
          <>
            <h1 className="mb-6 font-display text-3xl font-semibold">{booking.guest.firstName} {booking.guest.lastName}</h1>
            <BookingManager booking={booking} api={api} onChange={setBooking} role="owner" />
          </>
        )}
    </div>
  );
}

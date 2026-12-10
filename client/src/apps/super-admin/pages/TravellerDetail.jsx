import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Pencil, Plus, Trash2 } from 'lucide-react';
import { Badge, Button, ConfirmDialog, PageLoader, useToast } from '../../../components/ui';
import BookingsTable from '../../../components/booking/BookingsTable';
import { adminApi } from '../../../services/catalog';
import { getErrorMessage } from '../../../services/api';
import { formatDate, formatMoney } from '../../../utils/format';
import { Panel, InfoList, Initials, ConsentBadge } from '../components/AdminUI';
import TravellerFormModal from '../components/TravellerFormModal';
import AdminBookingForm from '../components/AdminBookingForm';

export default function TravellerDetail() {
  const { id } = useParams();
  const { t } = useTranslation();
  const toast = useToast();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(false);
  const [booking, setBooking] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => adminApi.traveller(id).then(setData).catch((err) => setError(getErrorMessage(err))), [id]);
  useEffect(() => { load(); }, [load]);

  if (error) return <p className="rounded-xl bg-red-50 p-4 text-red-700">{error}</p>;
  if (!data) return <PageLoader />;
  const u = data.traveller;

  const remove = async () => {
    setBusy(true);
    try { await adminApi.deleteTraveller(u.id); toast(t('admin.travellers.deletedToast'), 'success'); navigate('/super-admin/travellers'); } catch (err) { toast(getErrorMessage(err), 'error'); } finally { setBusy(false); setDeleting(false); }
  };

  return (
    <div className="mx-auto max-w-7xl animate-fade-up">
      <Link to="/super-admin/travellers" className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-gray-500 hover:text-ink"><ArrowLeft className="h-4 w-4" /> {t('admin.travellers.title')}</Link>
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <Initials first={u.firstName} last={u.lastName} className="h-14 w-14 text-lg" />
          <div>
            <h1 className="font-display text-3xl font-semibold">{u.firstName} {u.lastName}</h1>
            <div className="mt-1 flex items-center gap-2"><Badge tone={u.status === 'active' ? 'green' : 'red'} dot>{t(`userStatus.${u.status}`)}</Badge><ConsentBadge status={u.consent} /></div>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => setBooking(true)}><Plus className="h-4 w-4" /> {t('bookingsAdmin.new')}</Button>
          <Button variant="secondary" onClick={() => setEditing(true)}><Pencil className="h-4 w-4" /> {t('common.edit')}</Button>
          <Button variant="ghost" className="text-red-600 hover:bg-red-50" onClick={() => setDeleting(true)}><Trash2 className="h-4 w-4" /> {t('common.delete')}</Button>
        </div>
      </div>
      <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
        <Panel title={t('account.personal')}>
          <InfoList items={[
            [t('auth.email'), u.email],
            [t('auth.phone'), u.phone || '—'],
            [t('common.language'), u.language?.toUpperCase()],
            [t('admin.owners.cols.joined'), formatDate(u.createdAt)],
            [t('admin.owners.detail.lastLogin'), u.lastLoginAt ? formatDate(u.lastLoginAt) : '—'],
            [t('travellerAdmin.bookings'), u.bookings.total],
            [t('travellerAdmin.upcoming'), u.bookings.upcoming],
            [t('travellerAdmin.spent'), formatMoney(u.bookings.spent, 'eur', { decimals: 2 })],
          ]} />
        </Panel>
        <div>
          <h2 className="mb-3 font-semibold">{t('travellerAdmin.history')}</h2>
          <BookingsTable data={{ items: data.bookings, page: 1, pages: 1, total: data.bookings.length }} showOwner
            onOpen={(b) => navigate(`/super-admin/bookings/${b.id}`)} onPage={() => {}} emptyText={t('travellerAdmin.noBookings')} />
        </div>
      </div>
      <TravellerFormModal open={editing} traveller={u} onClose={() => setEditing(false)} onSaved={() => { toast(t('admin.owners.updatedToast'), 'success'); load(); }} />
      <AdminBookingForm open={booking} onClose={() => setBooking(false)} defaultTravellerId={u.id}
        onCreated={(b) => { toast(t('bookingsAdmin.createdToast', { ref: b.reference }), 'success'); load(); }} />
      <ConfirmDialog open={deleting} onClose={() => setDeleting(false)} onConfirm={remove} loading={busy} confirmLabel={t('common.delete')}
        title={t('admin.travellers.deleteTitle')} message={u.bookings.upcoming ? t('travellerAdmin.deleteBlocked', { count: u.bookings.upcoming }) : t('travellerAdmin.deleteText', { email: u.email })} />
    </div>
  );
}

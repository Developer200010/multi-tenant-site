import { useTranslation } from 'react-i18next';
import { Badge } from '../ui';

const STATUS_TONE = {
  pending: 'amber',
  confirmed: 'green',
  rejected: 'red',
  cancelled: 'gray',
  completed: 'blue',
  no_show: 'red',
  expired: 'gray',
};

const PAYMENT_TONE = {
  unpaid: 'gray',
  pending: 'amber',
  paid: 'green',
  partially_refunded: 'blue',
  refunded: 'blue',
  failed: 'red',
};

export function BookingStatusBadge({ status }) {
  const { t } = useTranslation();
  return <Badge tone={STATUS_TONE[status] || 'gray'} dot>{t(`bookingStatus.${status}`)}</Badge>;
}

export function PaymentStatusBadge({ status, method }) {
  const { t } = useTranslation();
  const label = status === 'unpaid' && method === 'property' ? t('bookingPayment.atProperty') : t(`bookingPayment.${status}`);
  return <Badge tone={PAYMENT_TONE[status] || 'gray'}>{label}</Badge>;
}

const SUB_TONE = { active: 'green', past_due: 'amber', canceled: 'red', expired: 'red', none: 'gray' };
export function SubscriptionStatusBadge({ status }) {
  const { t } = useTranslation();
  return <Badge tone={SUB_TONE[status] || 'gray'} dot>{t(`subStatus.${status || 'none'}`)}</Badge>;
}

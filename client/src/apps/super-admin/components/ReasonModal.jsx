import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Textarea, Modal } from '../../../components/ui';

// Asks for a reason (shown to the owner) before reject / suspend.
export default function ReasonModal({ open, title, text, confirmLabel, presets = [], onClose, onConfirm, loading }) {
  const { t } = useTranslation();
  const [reason, setReason] = useState('');
  useEffect(() => { if (open) setReason(''); }, [open]);
  const valid = reason.trim().length >= 5;

  return (
    <Modal open={open} onClose={onClose} title={title}
      footer={<><Button variant="secondary" onClick={onClose}>{t('common.cancel')}</Button><Button variant="danger" disabled={!valid} loading={loading} onClick={() => onConfirm(reason.trim())}>{confirmLabel}</Button></>}>
      <p className="mb-4 text-sm text-gray-600">{text}</p>
      {presets.length > 0 && (
        <div className="mb-3 flex flex-wrap gap-2">
          {presets.map((p) => (
            <button key={p} type="button" onClick={() => setReason(p)} className="rounded-full border border-gray-200 px-3 py-1 text-xs text-gray-700 hover:border-gray-400">{p}</button>
          ))}
        </div>
      )}
      <Textarea label={t('admin.reason')} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} rows={4} autoFocus
        hint={valid ? `${reason.length}/500` : t('admin.reasonHint')} />
    </Modal>
  );
}

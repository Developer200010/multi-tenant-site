import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { UploadCloud, Trash2, Star, GripVertical, ImagePlus } from 'lucide-react';
import { ConfirmDialog, useToast } from '../../../../components/ui';
import { usePropertyContext } from './PropertyContext';
import { getErrorMessage } from '../../../../services/api';
import { SectionHeader, WizardNav } from './sections';
import { compressImage } from '../../../../utils/compressImage';

// Originals up to 20 MB are accepted; they're shrunk in the browser, and the server takes max 4 MB.
const MAX_SIZE = 20 * 1024 * 1024;
const MAX_UPLOAD = 4 * 1024 * 1024;
const TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export default function PhotosSection({ property, onSaved }) {
  const { t } = useTranslation();
  const toast = useToast();
  const inputRef = useRef(null);
  const [progress, setProgress] = useState(null);
  const [dragOver, setDragOver] = useState(false);
  const [dragIndex, setDragIndex] = useState(null);
  const [toDelete, setToDelete] = useState(null);
  const [busy, setBusy] = useState(false);
  const { api: propertyApi, wizard } = usePropertyContext();
  const photos = property.photos || [];

  const upload = async (fileList) => {
    const files = [...fileList];
    const valid = files.filter((f) => TYPES.includes(f.type) && f.size <= MAX_SIZE);
    if (valid.length < files.length) toast(t('property.photos.invalid'), 'error');
    if (!valid.length) return;
    try {
      // One photo per request (hosting caps request size at 4.5 MB), shrunk first.
      let last;
      setProgress(0);
      for (let i = 0; i < valid.length; i += 1) {
        const file = await compressImage(valid[i]);
        if (file.size > MAX_UPLOAD) throw new Error(t('property.photos.invalid'));
        last = await propertyApi.uploadPhotos([file], (p) => setProgress(Math.round(((i + p / 100) / valid.length) * 100)));
      }
      onSaved(last, t('property.photos.uploaded', { count: valid.length }));
    } catch (err) {
      toast(getErrorMessage(err), 'error');
    } finally {
      setProgress(null);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const reorder = async (from, to) => {
    if (from === to || from == null) return;
    const ids = photos.map((p) => p._id);
    const [moved] = ids.splice(from, 1);
    ids.splice(to, 0, moved);
    try {
      onSaved(await propertyApi.reorderPhotos(ids), to === 0 ? t('property.photos.coverSet') : null);
    } catch (err) {
      toast(getErrorMessage(err), 'error');
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      onSaved(await propertyApi.deletePhoto(toDelete), t('property.photos.deleted'));
      setToDelete(null);
    } catch (err) {
      toast(getErrorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <SectionHeader title={t('property.photos.title')} text={t('property.photos.text', { count: photos.length })} />

      {/* Drop zone */}
      <div
        onDragOver={(e) => { e.preventDefault(); if (dragIndex == null) setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => { e.preventDefault(); setDragOver(false); if (e.dataTransfer.files?.length) upload(e.dataTransfer.files); }}
        onClick={() => inputRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && inputRef.current?.click()}
        className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-10 text-center transition ${
          dragOver ? 'border-brand bg-brand-light' : 'border-gray-300 hover:border-brand hover:bg-sand'}`}
      >
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-light text-brand"><UploadCloud className="h-6 w-6" /></span>
        <p className="mt-3 font-semibold">{t('property.photos.drop')}</p>
        <p className="mt-1 text-xs text-gray-500">{t('property.photos.rules')}</p>
        <input ref={inputRef} type="file" accept={TYPES.join(',')} multiple hidden onChange={(e) => upload(e.target.files)} />
        {progress != null && (
          <div className="mt-4 w-full max-w-xs">
            <div className="h-2 overflow-hidden rounded-full bg-gray-200"><div className="h-full bg-brand transition-all" style={{ width: `${progress}%` }} /></div>
            <p className="mt-1 text-xs text-gray-500">{t('property.photos.uploading', { progress })}</p>
          </div>
        )}
      </div>

      {photos.length > 0 ? (
        <>
          <p className="mb-3 mt-6 text-xs text-gray-500">{t('property.photos.reorderHint')}</p>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {photos.map((p, i) => (
              <li
                key={p._id}
                draggable
                onDragStart={() => setDragIndex(i)}
                onDragEnd={() => setDragIndex(null)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => { e.preventDefault(); e.stopPropagation(); reorder(dragIndex, i); setDragIndex(null); }}
                className={`group relative aspect-[4/3] overflow-hidden rounded-xl bg-gray-100 ring-2 transition ${
                  i === 0 ? 'ring-brand-accent sm:col-span-2 sm:row-span-2' : 'ring-transparent'} ${dragIndex === i ? 'opacity-40' : ''}`}
              >
                <img src={p.url} alt={p.caption || ''} className="h-full w-full object-cover" loading="lazy" />
                {i === 0 && <span className="absolute left-2 top-2 rounded-full bg-brand-accent px-2.5 py-1 text-[11px] font-bold text-white shadow">{t('property.photos.cover')}</span>}
                <span className="absolute left-2 bottom-2 hidden cursor-grab rounded-lg bg-white/90 p-1.5 text-gray-600 shadow group-hover:block"><GripVertical className="h-4 w-4" /></span>
                <div className="absolute right-2 top-2 flex gap-1 opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100">
                  {i > 0 && (
                    <button type="button" onClick={() => reorder(i, 0)} title={t('property.photos.makeCover')} aria-label={t('property.photos.makeCover')}
                      className="rounded-lg bg-white/95 p-1.5 text-gray-700 shadow hover:text-brand-accent"><Star className="h-4 w-4" /></button>
                  )}
                  <button type="button" onClick={() => setToDelete(p._id)} title={t('common.delete')} aria-label={t('common.delete')}
                    className="rounded-lg bg-white/95 p-1.5 text-gray-700 shadow hover:text-red-600"><Trash2 className="h-4 w-4" /></button>
                </div>
              </li>
            ))}
            <li>
              <button type="button" onClick={() => inputRef.current?.click()}
                className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-gray-300 text-sm text-gray-500 hover:border-brand hover:text-brand">
                <ImagePlus className="h-6 w-6" /> {t('property.photos.add')}
              </button>
            </li>
          </ul>
        </>
      ) : null}

      {wizard && (
        <WizardNav onNext={() => wizard.next()}
          hint={photos.length < 3 ? t('wizard.photosHint', { count: 3 - photos.length }) : ''} />
      )}

      <ConfirmDialog
        open={!!toDelete}
        onClose={() => setToDelete(null)}
        onConfirm={remove}
        loading={busy}
        title={t('property.photos.deleteTitle')}
        message={t('property.photos.deleteText')}
        confirmLabel={t('common.delete')}
      />
    </div>
  );
}

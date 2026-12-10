import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus, Pencil, Trash2, CornerDownRight } from 'lucide-react';
import { Button, Input, Modal, Switch, Badge, PageLoader, ConfirmDialog, useToast } from '../../../components/ui';
import { adminApi } from '../../../services/catalog';
import { getErrorMessage } from '../../../services/api';
import { CATEGORY_ICONS, categoryIcon } from '../../../utils/icons';
import { PageHeader, Panel } from '../components/AdminUI';

function CategoryModal({ open, value, onClose, onSaved }) {
  const { t } = useTranslation();
  const toast = useToast();
  const [form, setForm] = useState({ it: '', en: '', icon: 'Home', active: true });
  const [saving, setSaving] = useState(false);
  const editing = !!value?.id;

  useEffect(() => {
    if (open) setForm({ it: value?.name?.it || '', en: value?.name?.en || '', icon: value?.icon || 'Home', active: value?.active ?? true });
  }, [open, value]);

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    const body = { name: { it: form.it, en: form.en }, icon: form.icon, active: form.active };
    try {
      if (editing) await adminApi.updateCategory(value.id, body);
      else await adminApi.createCategory({ ...body, group: value.group, parentId: value.parentId || null });
      toast(t('admin.categories.saved'), 'success');
      onSaved();
    } catch (err) {
      toast(getErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const title = editing ? t('admin.categories.edit') : value?.parentId ? t('admin.categories.addSub') : t(value?.group === 'theme' ? 'admin.categories.addTheme' : 'admin.categories.addType');

  return (
    <Modal open={open} onClose={onClose} title={title}
      footer={<><Button variant="secondary" onClick={onClose}>{t('common.cancel')}</Button><Button type="submit" form="cat-form" loading={saving} disabled={!form.it || !form.en}>{t('common.save')}</Button></>}>
      <form id="cat-form" onSubmit={submit} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <Input label={t('admin.categories.nameIt')} value={form.it} onChange={(e) => setForm((f) => ({ ...f, it: e.target.value }))} autoFocus />
          <Input label={t('admin.categories.nameEn')} value={form.en} onChange={(e) => setForm((f) => ({ ...f, en: e.target.value }))} />
        </div>
        <div>
          <p className="mb-2 text-sm font-medium text-gray-700">{t('admin.categories.icon')}</p>
          <div className="grid grid-cols-8 gap-1.5 sm:grid-cols-9">
            {Object.entries(CATEGORY_ICONS).map(([name, Icon]) => (
              <button key={name} type="button" onClick={() => setForm((f) => ({ ...f, icon: name }))} title={name} aria-pressed={form.icon === name}
                className={`flex aspect-square items-center justify-center rounded-lg border transition ${form.icon === name ? 'border-brand bg-brand-light text-brand' : 'border-gray-200 text-gray-600 hover:border-gray-400'}`}>
                <Icon className="h-5 w-5" />
              </button>
            ))}
          </div>
        </div>
        <Switch label={t('admin.categories.active')} description={t('admin.categories.activeHint')} checked={form.active} onChange={(v) => setForm((f) => ({ ...f, active: v }))} />
      </form>
    </Modal>
  );
}

function Row({ c, lng, onEdit, onDelete, onAddSub, sub }) {
  const { t } = useTranslation();
  const Icon = categoryIcon(c.icon);
  return (
    <div className={`flex items-center gap-3 px-5 py-3 ${sub ? 'bg-gray-50/50 pl-10' : ''}`}>
      {sub && <CornerDownRight className="h-4 w-4 text-gray-300" />}
      <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${sub ? 'bg-white text-gray-600 ring-1 ring-gray-200' : 'bg-brand-light text-brand'}`}><Icon className="h-[18px] w-[18px]" /></span>
      <div className="min-w-0 flex-1">
        <p className={`truncate ${sub ? 'text-sm' : 'font-semibold'}`}>{c.name[lng]}</p>
        <p className="truncate text-xs text-gray-500">{c.name[lng === 'it' ? 'en' : 'it']} · /{c.slug}</p>
      </div>
      {!c.active && <Badge>{t('admin.categories.inactive')}</Badge>}
      <span className="hidden text-xs text-gray-500 sm:inline">{t('admin.categories.usage', { count: c.usage })}</span>
      <div className="flex gap-1">
        {onAddSub && <button onClick={onAddSub} className="rounded-lg p-2 text-gray-500 hover:bg-gray-100" title={t('admin.categories.addSub')}><Plus className="h-4 w-4" /></button>}
        <button onClick={onEdit} className="rounded-lg p-2 text-gray-500 hover:bg-gray-100" title={t('common.edit')}><Pencil className="h-4 w-4" /></button>
        <button onClick={onDelete} className="rounded-lg p-2 text-gray-500 hover:bg-red-50 hover:text-red-600" title={t('common.delete')}><Trash2 className="h-4 w-4" /></button>
      </div>
    </div>
  );
}

export default function Categories() {
  const { t, i18n } = useTranslation();
  const lng = i18n.resolvedLanguage === 'en' ? 'en' : 'it';
  const toast = useToast();
  const [data, setData] = useState(null);
  const [editing, setEditing] = useState(null);
  const [toDelete, setToDelete] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => adminApi.categories().then(setData).catch((err) => toast(getErrorMessage(err), 'error')), [toast]);
  useEffect(() => { load(); }, [load]);

  const remove = async () => {
    setBusy(true);
    try {
      await adminApi.deleteCategory(toDelete.id);
      toast(t('admin.categories.deleted'), 'success');
      setToDelete(null);
      load();
    } catch (err) {
      toast(getErrorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  if (!data) return <PageLoader />;

  return (
    <div className="mx-auto max-w-7xl animate-fade-up">
      <PageHeader title={t('admin.categories.title')} subtitle={t('admin.categories.subtitle')} />
      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <Panel padded={false} title={t('admin.categories.types')}
          action={<Button size="sm" onClick={() => setEditing({ group: 'type' })}><Plus className="h-4 w-4" /> {t('admin.categories.addType')}</Button>}>
          <p className="border-b border-gray-100 px-5 py-3 text-xs text-gray-500">{t('admin.categories.typesHint')}</p>
          <div className="divide-y divide-gray-100">
            {data.types.map((c) => (
              <div key={c.id}>
                <Row c={c} lng={lng} onEdit={() => setEditing(c)} onDelete={() => setToDelete(c)} onAddSub={() => setEditing({ group: 'type', parentId: c.id })} />
                {c.children.map((s) => <Row key={s.id} sub c={s} lng={lng} onEdit={() => setEditing(s)} onDelete={() => setToDelete(s)} />)}
              </div>
            ))}
          </div>
        </Panel>
        <Panel padded={false} title={t('admin.categories.themes')}
          action={<Button size="sm" onClick={() => setEditing({ group: 'theme' })}><Plus className="h-4 w-4" /> {t('admin.categories.addTheme')}</Button>}>
          <p className="border-b border-gray-100 px-5 py-3 text-xs text-gray-500">{t('admin.categories.themesHint')}</p>
          <div className="divide-y divide-gray-100">
            {data.themes.map((c) => <Row key={c.id} c={c} lng={lng} onEdit={() => setEditing(c)} onDelete={() => setToDelete(c)} />)}
          </div>
        </Panel>
      </div>
      <CategoryModal open={!!editing} value={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />
      <ConfirmDialog open={!!toDelete} onClose={() => setToDelete(null)} onConfirm={remove} loading={busy}
        title={t('admin.categories.deleteTitle')} message={t('admin.categories.deleteText', { name: toDelete?.name?.[lng] })} confirmLabel={t('common.delete')} />
    </div>
  );
}

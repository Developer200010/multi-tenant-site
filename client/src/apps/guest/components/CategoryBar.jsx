import { useTranslation } from 'react-i18next';
import { LayoutGrid } from 'lucide-react';
import { categoryIcon } from '../../../utils/icons';

// Theme chips (managed by the super admin under Categories → Themes).
export default function CategoryBar({ themes = [], value, onChange }) {
  const { t, i18n } = useTranslation();
  const lng = i18n.resolvedLanguage === 'en' ? 'en' : 'it';
  const items = [{ slug: null, Icon: LayoutGrid, label: t('categories.all') }, ...themes.map((c) => ({ slug: c.slug, Icon: categoryIcon(c.icon), label: c.name[lng] }))];

  return (
    <div className="scrollbar-none -mx-4 flex gap-8 overflow-x-auto px-4 sm:mx-0 sm:px-0" role="tablist">
      {items.map(({ slug, Icon, label }) => {
        const active = value === slug;
        return (
          <button key={slug ?? 'all'} role="tab" aria-selected={active} onClick={() => onChange(slug)}
            className={`flex shrink-0 flex-col items-center gap-2 border-b-2 pb-3 pt-1 text-xs font-semibold transition
              ${active ? 'border-ink text-ink' : 'border-transparent text-gray-500 hover:border-gray-300 hover:text-ink'}`}>
            <Icon className="h-6 w-6" strokeWidth={1.6} />
            {label}
          </button>
        );
      })}
    </div>
  );
}

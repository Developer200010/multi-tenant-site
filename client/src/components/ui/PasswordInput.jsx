import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Eye, EyeOff } from 'lucide-react';
import Input from './Input';

function strength(pw) {
  let score = 0;
  if (pw.length >= 8) score += 1;
  if (pw.length >= 12) score += 1;
  if (/[A-Za-z]/.test(pw) && /\d/.test(pw)) score += 1;
  if (/[^A-Za-z0-9]/.test(pw) || /[A-Z]/.test(pw)) score += 1;
  return score; // 0–4
}

const bars = ['bg-red-400', 'bg-orange-400', 'bg-yellow-400', 'bg-lime-500', 'bg-green-500'];
const labels = ['weak', 'weak', 'fair', 'good', 'strong'];

export default function PasswordInput({ showStrength = false, value = '', ...props }) {
  const { t } = useTranslation();
  const [visible, setVisible] = useState(false);
  const score = strength(value);

  return (
    <div>
      <Input
        type={visible ? 'text' : 'password'}
        value={value}
        rightSlot={
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
            aria-label={visible ? t('auth.hidePassword') : t('auth.showPassword')}
          >
            {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        }
        {...props}
      />
      {showStrength && value && (
        <div className="mt-2 flex items-center gap-2">
          <div className="flex flex-1 gap-1">
            {[0, 1, 2, 3].map((i) => (
              <span key={i} className={`h-1 flex-1 rounded-full ${i < score ? bars[score] : 'bg-gray-200'}`} />
            ))}
          </div>
          <span className="text-xs text-gray-500">{t(`auth.strength.${labels[score]}`)}</span>
        </div>
      )}
    </div>
  );
}

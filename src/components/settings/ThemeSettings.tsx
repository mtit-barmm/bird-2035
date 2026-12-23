import React from 'react';
import { Monitor, Moon, Sun } from 'lucide-react';
import { useTheme, type Theme } from '@/components/theme-provider';
import { useTr } from '@/lib/i18n';

const CHOICES: { id: Theme; name: string; text: string; icon: typeof Sun }[] = [
  { id: 'dark', name: 'Dark', text: 'Deep green and gold.', icon: Moon },
  { id: 'light', name: 'Light', text: 'White and pale green, with dark text.', icon: Sun },
  { id: 'system', name: 'Same as my device', text: 'Follows the setting on your phone or computer.', icon: Monitor },
];

const ThemeSettings: React.FC = () => {
  const tr = useTr();
  const { theme, setTheme } = useTheme();
  return (
    <fieldset className="space-y-3">
      <legend className="text-xl font-bold text-white mb-1">{tr('Theme')}</legend>
      <p className="text-sm text-[#ecfdf5]/85">{tr('The choice takes effect at once and is kept in this browser.')}</p>
      <div className="grid gap-3 sm:grid-cols-3">
        {CHOICES.map(({ id, name, text, icon: Icon }) => (
          <label key={id} className={`rounded-xl border p-4 cursor-pointer bg-[#022c22]/60 focus-within:ring-2 focus-within:ring-[#C9A84C] ${theme === id ? 'border-[#C9A84C]' : 'border-[#C9A84C]/20'}`}>
            <span className="flex items-center gap-2 font-semibold text-white">
              <input type="radio" name="theme" value={id} checked={theme === id} onChange={() => setTheme(id)} className="accent-[#C9A84C]" />
              <Icon className="w-4 h-4 text-[#C9A84C]" aria-hidden="true" /> {tr(name)}
            </span>
            <span className="block text-sm text-[#a3bfb3] mt-1">{tr(text)}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
};

export default ThemeSettings;

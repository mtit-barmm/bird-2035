import React from 'react';
import { LANGUAGES, setLanguage, useLanguage, useTr } from '@/lib/i18n';

const LanguageSettings: React.FC = () => {
  const tr = useTr();
  const language = useLanguage();
  return (
    <fieldset className="space-y-3">
      <legend className="text-xl font-bold text-white mb-1">{tr('Language')}</legend>
      <p className="text-sm text-[#ecfdf5]/85">{tr('The choice takes effect at once and is kept in this browser.')}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        {LANGUAGES.map(({ id, name }) => (
          <label key={id} className={`rounded-xl border p-4 cursor-pointer bg-[#022c22]/60 focus-within:ring-2 focus-within:ring-[#C9A84C] ${language === id ? 'border-[#C9A84C]' : 'border-[#C9A84C]/20'}`}>
            <span lang={id} className="flex items-center gap-2 font-semibold text-white">
              <input type="radio" name="language" value={id} checked={language === id} onChange={() => setLanguage(id)} className="accent-[#C9A84C]" /> {name}
            </span>
          </label>
        ))}
      </div>
      <p className="text-sm text-[#a3bfb3]">
        {tr('This changes the menus, sign-in, Settings and notifications. The planning screens, the report, KPI names and your plans stay in English.')}
      </p>
    </fieldset>
  );
};

/** For the sign-in dialog, where Settings is not in reach yet. */
export const LanguagePicker: React.FC = () => {
  const language = useLanguage();
  return (
    <div className="mt-6 flex justify-center gap-4 text-sm">
      {LANGUAGES.map(({ id, name }) => (
        <button key={id} type="button" lang={id} aria-pressed={language === id} onClick={() => setLanguage(id)}
          className={language === id ? 'text-gold font-semibold' : 'text-white/50 hover:text-white'}>{name}</button>
      ))}
    </div>
  );
};

export default LanguageSettings;

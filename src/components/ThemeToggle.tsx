import React from 'react';
import { Moon, Sun } from 'lucide-react';
import { useTr } from '@/lib/i18n';
import { useTheme } from '@/components/theme-provider';

/** One press switches between light and dark. "Same as my device" is in Settings, Theme. */
const ThemeToggle: React.FC = () => {
  const { resolvedTheme, setTheme } = useTheme();
  const next = resolvedTheme === 'dark' ? 'light' : 'dark';
  const tr = useTr();
  const label = tr(`Switch to ${next} theme`);
  const Icon = next === 'light' ? Sun : Moon;
  return (
    <button
      type="button" id="topbar-btn-theme" onClick={() => setTheme(next)}
      aria-label={label} title={label}
      className="w-9 h-9 shrink-0 rounded-xl flex items-center justify-center border border-[#C9A84C]/20 bg-[#022c22]/60 text-[#E8C560] hover:border-[#C9A84C]/50 transition-colors focus:outline-none focus:ring-2 focus:ring-[#C9A84C]"
    >
      <Icon className="w-4 h-4" aria-hidden="true" />
    </button>
  );
};

export default ThemeToggle;

import { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import { cn } from './ui';

export function ThemeToggle({ className, light = false }: { className?: string; light?: boolean }) {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'));

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', dark);
    try {
      localStorage.setItem('sb-theme', dark ? 'dark' : 'light');
    } catch (e) {}
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', dark ? '#080D20' : '#0B1437');
  }, [dark]);

  return (
    <button
      type="button"
      onClick={() => setDark((value) => !value)}
      aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
      aria-pressed={dark}
      title={dark ? 'Light mode' : 'Dark mode'}
      className={cn(
        'grid h-9 w-9 place-items-center rounded-xl border transition',
        light
          ? 'border-white/15 bg-white/10 text-white hover:bg-white/15'
          : 'border-line bg-surface text-muted hover:border-ink-300 hover:text-body',
        className,
      )}
    >
      {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
    </button>
  );
}

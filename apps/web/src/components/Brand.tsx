import { cn } from './ui';

export function BrandMark({ className }: { className?: string }) {
  return (
    <span className={cn('grid h-10 w-10 place-items-center rounded-xl bg-brand-600 text-white shadow-soft ring-1 ring-brand-700/20', className)}>
      <svg viewBox="0 0 32 32" fill="none" className="h-5 w-5" aria-hidden="true">
        <path d="M4 25V15.5C4 9.7 8.7 5 14.5 5h3C23.3 5 28 9.7 28 15.5V25" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
        <path d="M9 25v-8.2A7 7 0 0 1 16 9.8a7 7 0 0 1 7 7V25" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" opacity="0.65" />
        <path d="M2.5 25h27" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
        <circle cx="16" cy="16.5" r="1.6" fill="#F5A524" />
      </svg>
    </span>
  );
}

export function Wordmark({ light = false, className }: { light?: boolean; className?: string }) {
  return (
    <span className={cn('flex items-center gap-2.5', className)}>
      <BrandMark className={light ? 'bg-white text-ink-900 ring-white/30' : undefined} />
      <span className={cn('font-display text-[19px] font-extrabold tracking-[-0.04em]', light ? 'text-white' : 'text-ink-900')}>
        SchoolBridge<span className="text-marigold-500">.</span>
      </span>
    </span>
  );
}

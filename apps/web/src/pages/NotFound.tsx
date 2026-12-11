import { Link } from 'react-router-dom';
import { ArrowLeft, Compass } from 'lucide-react';
import { Wordmark } from '../components/Brand';

export default function NotFound() {
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-ink-900 px-4 text-center text-white">
      <div className="pointer-events-none absolute inset-0 bg-bridge-grid opacity-50" />
      <div className="pointer-events-none absolute -right-24 top-0 h-96 w-96 rounded-full bg-brand-500/20 blur-[110px]" />
      <div className="pointer-events-none absolute -bottom-24 -left-24 h-80 w-80 rounded-full bg-marigold-500/10 blur-[100px]" />
      <div className="relative">
        <Link to="/" aria-label="SchoolBridge home"><Wordmark light /></Link>
        <span className="mx-auto mt-12 grid h-16 w-16 place-items-center rounded-2xl border border-white/10 bg-white/5 text-marigold-300">
          <Compass className="h-7 w-7" />
        </span>
        <p className="mt-6 font-display text-7xl font-semibold tracking-[-0.04em] text-white/90">404</p>
        <h1 className="mt-3 font-display text-2xl font-semibold text-white">This page took a different route.</h1>
        <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-white/50">The page you are looking for does not exist, or it may have moved.</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link to="/" className="inline-flex items-center gap-2 rounded-xl bg-marigold-400 px-5 py-3 text-sm font-bold text-ink-900 transition hover:bg-marigold-300">
            <ArrowLeft className="h-4 w-4" /> Back to home
          </Link>
          <Link to="/jobs" className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/10">
            Browse jobs
          </Link>
        </div>
      </div>
    </div>
  );
}

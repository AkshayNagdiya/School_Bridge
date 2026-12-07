import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Briefcase, GraduationCap, LogIn, Menu, X } from 'lucide-react';
import { useState } from 'react';
import { useAuth, authLanding } from '../store/auth';
import { cn } from '../components/ui';

const links = [
  { to: '/', label: 'Home' },
  { to: '/jobs', label: 'Jobs' },
  { to: '/services', label: 'Services' },
  { to: '/about', label: 'About' },
  { to: '/contact', label: 'Contact' },
];

export default function PublicLayout() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <Link to="/" className="flex items-center gap-2">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-700 text-white">
              <GraduationCap className="h-5 w-5" />
            </span>
            <span className="text-lg font-semibold text-slate-900">SchoolBridge</span>
          </Link>

          <nav className="hidden items-center gap-1 md:flex">
            {links.map((l) => (
              <NavLink
                key={l.to}
                to={l.to}
                end={l.to === '/'}
                className={({ isActive }) =>
                  cn(
                    'rounded-lg px-3 py-2 text-sm font-medium',
                    isActive ? 'bg-brand-50 text-brand-800' : 'text-slate-600 hover:bg-slate-100',
                  )
                }
              >
                {l.label}
              </NavLink>
            ))}
          </nav>

          <div className="hidden items-center gap-2 md:flex">
            <Link to="/jobs" className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100">
              <Briefcase className="h-4 w-4" /> Find jobs
            </Link>
            {user ? (
              <button onClick={() => navigate(authLanding(user.role))} className="btn-primary">
                Go to dashboard
              </button>
            ) : (
              <Link to="/login" className="btn-primary">
                <LogIn className="h-4 w-4" /> Sign in
              </Link>
            )}
          </div>

          <button onClick={() => setOpen((v) => !v)} className="rounded-lg p-2 text-slate-600 md:hidden">
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
        {open && (
          <div className="border-t border-slate-200 bg-white px-4 py-3 md:hidden">
            <div className="flex flex-col gap-1">
              {links.map((l) => (
                <NavLink key={l.to} to={l.to} end={l.to === '/'} onClick={() => setOpen(false)} className="rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-slate-100">
                  {l.label}
                </NavLink>
              ))}
              {user ? (
                <button onClick={() => navigate(authLanding(user.role))} className="btn-primary mt-2">
                  Go to dashboard
                </button>
              ) : (
                <Link to="/login" onClick={() => setOpen(false)} className="btn-primary mt-2">
                  Sign in
                </Link>
              )}
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:grid-cols-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-700 text-white">
                <GraduationCap className="h-4 w-4" />
              </span>
              <span className="font-semibold text-slate-900">SchoolBridge</span>
            </div>
            <p className="mt-3 max-w-xs text-sm text-slate-500">
              One platform for school supplies, services, courses and hiring. Verified vendors, transparent quotations, secure payments.
            </p>
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-800">Platform</p>
            <div className="mt-3 flex flex-col gap-2 text-sm text-slate-500">
              <Link to="/jobs" className="hover:text-brand-700">Open jobs</Link>
              <Link to="/services" className="hover:text-brand-700">What schools can buy</Link>
              <Link to="/about" className="hover:text-brand-700">About us</Link>
            </div>
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-800">Get started</p>
            <div className="mt-3 flex flex-col gap-2 text-sm text-slate-500">
              <Link to="/contact" className="hover:text-brand-700">Register your interest</Link>
              <Link to="/login" className="hover:text-brand-700">Partner / admin sign in</Link>
              <Link to="/application-status" className="hover:text-brand-700">Track your application</Link>
            </div>
          </div>
        </div>
        <div className="border-t border-slate-100 py-4 text-center text-xs text-slate-400">
          © {new Date().getFullYear()} SchoolBridge. All rights reserved.
        </div>
      </footer>
    </div>
  );
}

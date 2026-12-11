import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { ArrowRight, ArrowUp, Building2, CheckCircle2, Globe2, GraduationCap, LogIn, Menu, ShieldCheck, Store, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { useAuth, authLanding } from '../store/auth';
import { cn } from '../components/ui';
import { Wordmark } from '../components/Brand';
import { ThemeToggle } from '../components/ThemeToggle';
import { I18nProvider, useI18n, type Lang } from '../lib/i18n';
import { api } from '../lib/api';

function LanguageSwitch({ light = false, onSelect }: { light?: boolean; onSelect?: () => void }) {
  const { lang, setLang } = useI18n();
  const options: Array<{ value: Lang; label: string }> = [
    { value: 'en', label: 'EN' },
    { value: 'hi', label: 'हिं' },
  ];
  return (
    <div
      className={cn(
        'inline-flex items-center rounded-lg border p-0.5 text-[11px] font-bold',
        light ? 'border-white/15 bg-white/10 text-white/70' : 'border-line bg-surface text-muted',
      )}
      aria-label="Language"
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          onClick={() => {
            setLang(option.value);
            onSelect?.();
          }}
          aria-pressed={lang === option.value}
          className={cn(
            'rounded-md px-2 py-1 transition',
            lang === option.value
              ? light
                ? 'bg-white text-ink-900'
                : 'bg-brand-50 text-brand-700'
              : light
                ? 'hover:text-white'
                : 'hover:text-body',
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

function FooterLink({ to, children }: { to: string; children: string }) {
  return (
    <Link to={to} className="group inline-flex items-center gap-1.5 text-sm text-white/55 transition hover:text-white">
      {children}
      <ArrowRight className="h-3 w-3 -translate-x-1 opacity-0 transition group-hover:translate-x-0 group-hover:opacity-100" />
    </Link>
  );
}

type FooterRole = 'school' | 'vendor' | 'teacher';

const footerRoles = [
  { id: 'school', label: 'School', icon: Building2, type: 'SCHOOL_INTEREST' },
  { id: 'vendor', label: 'Vendor', icon: Store, type: 'VENDOR_INTEREST' },
  { id: 'teacher', label: 'Teacher', icon: GraduationCap, type: 'CONTACT' },
] as const;

function FooterCommandCenter() {
  const [role, setRole] = useState<FooterRole>('school');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<'idle' | 'sending' | 'done' | 'error'>('idle');
  const [error, setError] = useState('');
  const activeRole = footerRoles.find((item) => item.id === role) ?? footerRoles[0];

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus('sending');
    setError('');
    try {
      await api.post('/public/enquiries', {
        type: activeRole.type,
        name: name.trim(),
        email: email.trim(),
        organisation: role === 'teacher' ? 'Teacher / candidate' : undefined,
        message: `Footer command centre: ${role} interest from ${name.trim() || 'website visitor'}.`,
      });
      setStatus('done');
    } catch (err) {
      setStatus('error');
      setError(err instanceof Error ? err.message : 'Could not send your request.');
    }
  }

  if (status === 'done') {
    return (
      <div className="flex min-h-[112px] flex-col justify-center rounded-xl border border-success-400/25 bg-success-500/10 p-4">
        <p className="inline-flex items-center gap-2 text-sm font-bold text-success-300">
          <CheckCircle2 className="h-4 w-4" /> Request received
        </p>
        <p className="mt-1 text-xs leading-5 text-white/55">We will reply within one working day. No sales calls.</p>
        <button
          type="button"
          onClick={() => {
            setStatus('idle');
            setName('');
            setEmail('');
          }}
          className="mt-3 self-start text-xs font-bold text-marigold-300 transition hover:text-marigold-200"
        >
          Send another
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-2.5">
      <div className="flex flex-wrap gap-1.5">
        {footerRoles.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setRole(item.id)}
            aria-pressed={role === item.id}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition',
              role === item.id
                ? 'bg-marigold-400 text-ink-900'
                : 'border border-white/10 bg-white/[0.04] text-white/55 hover:text-white',
            )}
          >
            <item.icon className="h-3.5 w-3.5" /> {item.label}
          </button>
        ))}
      </div>
      <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
        <label className="sr-only" htmlFor="footer-name">Your name</label>
        <input
          id="footer-name"
          required
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Your name"
          className="h-10 min-w-0 rounded-lg border border-white/10 bg-white/[0.04] px-3 text-sm text-white outline-none transition placeholder:text-white/30 focus:border-marigold-300/60"
        />
        <label className="sr-only" htmlFor="footer-email">Work email</label>
        <input
          id="footer-email"
          required
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="Work email"
          className="h-10 min-w-0 rounded-lg border border-white/10 bg-white/[0.04] px-3 text-sm text-white outline-none transition placeholder:text-white/30 focus:border-marigold-300/60"
        />
        <button
          type="submit"
          disabled={status === 'sending'}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-white px-4 text-sm font-bold text-ink-900 transition hover:bg-marigold-300 disabled:cursor-wait disabled:opacity-70"
        >
          {status === 'sending' ? 'Sending' : 'Request callback'} <ArrowRight className="h-4 w-4" />
        </button>
      </div>
      {status === 'error' && <p className="text-xs text-red-300">{error}</p>}
    </form>
  );
}

function PublicShell() {
  const { user } = useAuth();
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const navigate = useNavigate();

  const links = [
    { to: '/jobs', label: t('nav.jobs') },
    { to: '/services', label: t('nav.schools') },
    { to: '/contact', label: t('nav.vendors') },
    { to: '/about', label: t('nav.about') },
    { to: '/contact', label: t('nav.contact'), exact: true },
  ];

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open]);

  return (
    <div className="flex min-h-screen flex-col bg-canvas">
      <a
        href="#public-main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[60] focus:rounded-xl focus:bg-surface focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-body focus:shadow-lift"
      >
        Skip to content
      </a>

      <header
        className={cn(
          'sticky top-0 z-40 border-b transition-all duration-300 print:hidden',
          scrolled
            ? 'border-line bg-surface/85 shadow-soft backdrop-blur-xl'
            : 'border-transparent bg-transparent',
        )}
      >
        <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link to="/" className="shrink-0" aria-label="SchoolBridge home">
            <Wordmark />
          </Link>

          <nav className="hidden items-center gap-0.5 xl:flex" aria-label="Main navigation">
            {links.map((link) => (
              <NavLink
                key={link.label}
                to={link.to}
                className={({ isActive }) =>
                  cn(
                    'rounded-lg px-3 py-2 text-[13px] font-semibold transition',
                    isActive ? 'bg-brand-50 text-brand-700' : 'text-muted hover:bg-canvas hover:text-body',
                  )
                }
              >
                {link.label}
              </NavLink>
            ))}
          </nav>

          <div className="hidden items-center gap-2 xl:flex">
            <LanguageSwitch />
            <ThemeToggle />
            {user ? (
              <button
                type="button"
                onClick={() => navigate(authLanding(user.role))}
                className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-[13px] font-bold text-white transition hover:bg-brand-700"
              >
                {t('nav.dashboard')} <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <>
                <Link
                  to="/login"
                  className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2.5 text-[13px] font-semibold text-muted transition hover:text-body"
                >
                  <LogIn className="h-4 w-4" /> {t('nav.signIn')}
                </Link>
                <Link
                  to="/contact"
                  className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-[13px] font-bold text-white transition hover:bg-brand-700"
                >
                  {t('nav.registerSchool')} <ArrowRight className="h-4 w-4" />
                </Link>
              </>
            )}
          </div>

          <div className="flex items-center gap-2 xl:hidden">
            <ThemeToggle />
            <button
              onClick={() => setOpen((value) => !value)}
              className="grid h-9 w-9 place-items-center rounded-xl border border-line bg-surface text-muted"
              aria-label="Toggle menu"
              aria-expanded={open}
              aria-controls="public-mobile-menu"
            >
              {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {open && (
          <div id="public-mobile-menu" className="border-t border-line bg-surface px-4 py-4 xl:hidden">
            <nav className="flex flex-col gap-1" aria-label="Mobile navigation">
              {links.map((link) => (
                <NavLink
                  key={link.label}
                  to={link.to}
                  onClick={() => setOpen(false)}
                  className={({ isActive }) =>
                    cn(
                      'rounded-xl px-3 py-2.5 text-sm font-semibold',
                      isActive ? 'bg-brand-50 text-brand-700' : 'text-muted hover:bg-canvas hover:text-body',
                    )
                  }
                >
                  {link.label}
                </NavLink>
              ))}
            </nav>
            <div className="mt-4 flex items-center justify-between border-t border-line pt-4">
              <LanguageSwitch onSelect={() => setOpen(false)} />
              <span className="text-xs font-semibold text-muted">EN / हिंदी</span>
            </div>
            <div className="mt-4 grid gap-2">
              {user ? (
                <button
                  onClick={() => {
                    setOpen(false);
                    navigate(authLanding(user.role));
                  }}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-3 text-sm font-bold text-white"
                >
                  {t('nav.dashboard')} <ArrowRight className="h-4 w-4" />
                </button>
              ) : (
                <>
                  <Link
                    to="/contact"
                    onClick={() => setOpen(false)}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-3 text-sm font-bold text-white"
                  >
                    {t('nav.registerSchool')} <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    to="/login"
                    onClick={() => setOpen(false)}
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-line px-4 py-3 text-sm font-semibold text-body"
                  >
                    <LogIn className="h-4 w-4" /> {t('nav.signIn')}
                  </Link>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      <main id="public-main" className="flex-1">
        <Outlet />
      </main>

      <footer className="relative overflow-hidden bg-ink-950 text-white print:hidden">
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-8 border-b border-white/10 pb-14 pt-20 lg:grid-cols-[1.15fr_0.85fr] lg:items-end lg:pb-16 lg:pt-24">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-marigold-300">Start with clarity</p>
              <h2 className="mt-4 max-w-2xl font-display text-4xl font-bold leading-[1.05] tracking-[-0.04em] sm:text-5xl">
                One place for every school decision.
              </h2>
              <p className="mt-4 max-w-xl text-sm leading-6 text-white/55">
                Procurement, hiring, and placement records built around trust.
              </p>
            </div>
            <div className="flex flex-wrap gap-3 lg:justify-end">
              <Link to="/contact" className="inline-flex items-center gap-2 rounded-xl bg-marigold-400 px-5 py-3 text-sm font-bold text-ink-900 transition hover:bg-marigold-300">
                {t('nav.registerSchool')} <ArrowRight className="h-4 w-4" />
              </Link>
              <Link to="/contact" className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/10">
                Talk to our team
              </Link>
            </div>
          </div>

          <div className="grid gap-10 py-12 lg:grid-cols-[1.2fr_2fr] lg:gap-16">
            <div>
              <Wordmark light />
              <p className="mt-5 max-w-sm text-sm leading-6 text-white/55">{t('footer.tagline')}</p>
              <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-white/65">
                <ShieldCheck className="h-4 w-4 text-marigold-300" /> Built for schools, accountable by design
              </div>
            </div>

            <div className="grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-4">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-white/35">{t('footer.platform')}</p>
                <div className="mt-4 flex flex-col items-start gap-2.5">
                  <FooterLink to="/jobs">{t('nav.jobs')}</FooterLink>
                  <FooterLink to="/services">Supplies & services</FooterLink>
                  <FooterLink to="/application-status">Track application</FooterLink>
                  <FooterLink to="/confirm-placement">Confirm placement</FooterLink>
                </div>
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-white/35">{t('footer.organisations')}</p>
                <div className="mt-4 flex flex-col items-start gap-2.5">
                  <FooterLink to="/contact">{t('nav.registerSchool')}</FooterLink>
                  <FooterLink to="/contact">{t('nav.becomeVendor')}</FooterLink>
                  <FooterLink to="/login">Partner sign in</FooterLink>
                </div>
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-white/35">{t('footer.company')}</p>
                <div className="mt-4 flex flex-col items-start gap-2.5">
                  <FooterLink to="/about">About SchoolBridge</FooterLink>
                  <FooterLink to="/about">How it works</FooterLink>
                  <FooterLink to="/contact">{t('nav.contact')}</FooterLink>
                  <FooterLink to="/jobs">{t('nav.findJobs')}</FooterLink>
                </div>
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-white/35">Trust & legal</p>
                <div className="mt-4 flex flex-col items-start gap-2.5">
                  <FooterLink to="/contact">Privacy & trust</FooterLink>
                  <FooterLink to="/contact">Terms of use</FooterLink>
                  <FooterLink to="/contact">Refund policy</FooterLink>
                  <FooterLink to="/contact">Grievance & support</FooterLink>
                </div>
              </div>
            </div>
          </div>

          <div className="grid gap-6 border-y border-white/10 py-8 lg:grid-cols-[0.9fr_1.1fr] lg:items-center lg:gap-12">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-marigold-300">Start a requirement</p>
              <h2 className="mt-2 max-w-md font-display text-2xl font-bold leading-tight tracking-[-0.03em] text-white">
                Tell us what your school needs.
              </h2>
              <p className="mt-2 max-w-md text-sm leading-6 text-white/55">
                One short brief. Verified quotes, vendors, and candidates follow.
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px] text-white/40">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-success-400" /> Response within one working day
                </span>
                <span>Mon–Sat · 9:00–18:00 IST</span>
              </div>
            </div>
            <FooterCommandCenter />
          </div>

          <div className="flex flex-col gap-5 py-6 text-xs text-white/35 sm:flex-row sm:items-center sm:justify-between">
            <p>© {new Date().getFullYear()} SchoolBridge. {t('footer.rights')}</p>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              <p className="inline-flex items-center gap-1.5">
                <Globe2 className="h-3.5 w-3.5" /> {t('footer.made')}
              </p>
              <button
                type="button"
                onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                className="inline-flex items-center gap-1.5 font-semibold text-white/50 transition hover:text-white"
              >
                Back to top <ArrowUp className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="pointer-events-none select-none overflow-hidden border-t border-white/5 pt-4 pb-8">
            <p className="whitespace-nowrap font-display text-[clamp(2.75rem,14vw,12rem)] font-bold leading-none tracking-[-0.075em] text-white/[0.055]">
              SchoolBridge<span className="text-marigold-400/30">.</span>
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default function PublicLayout() {
  return (
    <I18nProvider>
      <PublicShell />
    </I18nProvider>
  );
}

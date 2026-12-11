import { FormEvent, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, BadgeCheck, CheckCircle2, LockKeyhole, ShieldCheck, Sparkles } from 'lucide-react';
import { authLanding, useAuth } from '../../store/auth';
import { Button, ErrorNote, Field, Input } from '../../components/ui';
import { Wordmark } from '../../components/Brand';

const demoAccounts = [
  { label: 'Admin', email: 'admin@platform.test' },
  { label: 'School', email: 'school@platform.test' },
  { label: 'Vendor', email: 'vendor@platform.test' },
];

export default function Login() {
  const { login, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (user) {
    const from = (location.state as { from?: string } | null)?.from;
    return <Navigate to={from || authLanding(user.role)} replace />;
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const loggedIn = await login(email, password);
      const from = (location.state as { from?: string } | null)?.from;
      navigate(from || authLanding(loggedIn.role), { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not sign in');
    } finally {
      setLoading(false);
    }
  }

  function useDemo(demoEmail: string) {
    setEmail(demoEmail);
    setPassword('Admin@12345');
    setError(null);
  }

  return (
    <div className="grid min-h-screen bg-paper lg:grid-cols-[1.05fr_0.95fr]">
      <aside className="relative hidden overflow-hidden bg-ink-900 p-10 text-white lg:flex lg:flex-col lg:justify-between xl:p-14">
        <div className="pointer-events-none absolute inset-0 bg-bridge-grid opacity-50" />
        <div className="pointer-events-none absolute -right-24 top-10 h-96 w-96 rounded-full bg-brand-500/20 blur-[100px]" />
        <div className="pointer-events-none absolute -bottom-20 -left-20 h-80 w-80 rounded-full bg-marigold-500/10 blur-[90px]" />

        <div className="relative">
          <Link to="/" aria-label="SchoolBridge home"><Wordmark light /></Link>
          <div className="mt-16 max-w-lg">
            <p className="eyebrow-light"><ShieldCheck className="h-4 w-4" /> One accountable platform</p>
            <h1 className="mt-5 font-display text-4xl font-semibold leading-[1.06] tracking-[-0.03em] xl:text-5xl">Run procurement and hiring with a clear record.</h1>
            <p className="mt-5 text-sm leading-7 text-white/55">Verified schools and vendors, transparent quotations, protected payments, and hiring records that both sides can trust.</p>
          </div>
        </div>

        <div className="relative grid gap-3">
          {[
            { icon: BadgeCheck, title: 'Verified participants', desc: 'Reviewed before they transact.' },
            { icon: LockKeyhole, title: 'Protected workflows', desc: 'Contacts unlock through the platform.' },
            { icon: Sparkles, title: 'Clear decisions', desc: 'Line-item quotations and recorded offers.' },
          ].map((item) => (
            <div key={item.title} className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.04] p-3.5 backdrop-blur">
              <span className="grid h-10 w-10 place-items-center rounded-lg bg-white/10 text-marigold-300"><item.icon className="h-5 w-5" /></span>
              <div>
                <p className="text-sm font-semibold text-white">{item.title}</p>
                <p className="text-xs text-white/45">{item.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </aside>

      <main className="flex items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-[420px]">
          <div className="mb-8 lg:hidden">
            <Link to="/" aria-label="SchoolBridge home"><Wordmark /></Link>
          </div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-brand-700">Welcome back</p>
          <h1 className="mt-2 font-display text-3xl font-semibold tracking-[-0.02em] text-ink-900 sm:text-4xl">Sign in to SchoolBridge</h1>
          <p className="mt-2 text-sm text-ink-500">Admin, school, and vendor access in one place.</p>

          <form onSubmit={onSubmit} className="mt-8 space-y-4">
            {error && <ErrorNote>{error}</ErrorNote>}
            <Field label="Email address"><Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="you@school.example" /></Field>
            <Field label="Password"><Input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" placeholder="Enter your password" /></Field>
            <Button type="submit" loading={loading} className="w-full" size="lg">Sign in <ArrowRight className="h-4 w-4" /></Button>
            <div className="flex justify-between text-xs">
              <Link to="/forgot-password" className="font-medium text-brand-700 hover:underline">Forgot password?</Link>
              <Link to="/application-status" className="text-ink-500 hover:text-brand-700">Track an application</Link>
            </div>
          </form>

          <div className="mt-8 rounded-2xl border border-ink-100 bg-white p-4 shadow-soft">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-brand-700" />
              <p className="text-xs font-semibold text-ink-800">Demo access</p>
            </div>
            <p className="mt-1 text-[11px] leading-5 text-ink-400">Choose an account to fill the form. Password: <span className="font-semibold text-ink-600">Admin@12345</span></p>
            <div className="mt-3 grid grid-cols-3 gap-2">
              {demoAccounts.map((demo) => (
                <button key={demo.email} type="button" onClick={() => useDemo(demo.email)} className="rounded-lg border border-ink-100 px-2 py-2 text-[11px] font-semibold text-ink-600 transition hover:border-brand-200 hover:bg-brand-50 hover:text-brand-800">
                  {demo.label}
                </button>
              ))}
            </div>
          </div>

          <p className="mt-6 text-center text-[11px] text-ink-400">
            By continuing you agree to our <Link to="/contact" className="text-brand-700 hover:underline">platform terms</Link>.
          </p>
        </div>
      </main>
    </div>
  );
}

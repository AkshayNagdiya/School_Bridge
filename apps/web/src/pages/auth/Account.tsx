import { FormEvent, ReactNode, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../../lib/api';
import { Button, Card, ErrorNote, Field, Input } from '../../components/ui';
import { Wordmark } from '../../components/Brand';

function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-paper">
      <header className="border-b border-ink-100 bg-white/80 backdrop-blur">
        <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" aria-label="SchoolBridge home"><Wordmark /></Link>
          <Link to="/login" className="text-sm font-semibold text-ink-500 transition hover:text-brand-700">Back to sign in</Link>
        </div>
      </header>
      <main className="mx-auto max-w-md px-4 py-12 sm:py-16">{children}</main>
    </div>
  );
}

export function AcceptInvite() {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const navigate = useNavigate();

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (password !== confirm) {
      setError('Passwords do not match');
      return;
    }
    setLoading(true);
    try {
      await api.post('/auth/accept-invite', { token, password });
      setDone(true);
      setTimeout(() => navigate('/login'), 1500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not accept invite');
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell>
      <Card className="w-full max-w-md p-6">
        <h1 className="text-xl font-bold text-ink-900">Set your password</h1>
        <p className="mt-1 text-sm text-ink-500">Choose a password to activate your account.</p>
        {done ? (
          <p className="mt-6 rounded-lg bg-brand-50 px-4 py-3 text-sm text-brand-700">Account activated. Redirecting to sign in…</p>
        ) : (
          <form onSubmit={onSubmit} className="mt-5 space-y-4">
            {error && <ErrorNote>{error}</ErrorNote>}
            {!token && <ErrorNote>This invite link is missing a token.</ErrorNote>}
            <Field label="New password"><Input type="password" minLength={8} required value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
            <Field label="Confirm password"><Input type="password" minLength={8} required value={confirm} onChange={(e) => setConfirm(e.target.value)} /></Field>
            <Button type="submit" loading={loading} className="w-full">Activate account</Button>
          </form>
        )}
        <p className="mt-4 text-center text-sm text-ink-500"><Link to="/login" className="text-brand-700 hover:underline">Back to sign in</Link></p>
      </Card>
    </AuthShell>
  );
}

export function ResetPassword() {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const navigate = useNavigate();

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (password !== confirm) {
      setError('Passwords do not match');
      return;
    }
    setLoading(true);
    try {
      await api.post('/auth/reset-password', { token, password });
      setDone(true);
      setTimeout(() => navigate('/login'), 1500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not reset password');
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell>
      <Card className="w-full max-w-md p-6">
        <h1 className="text-xl font-bold text-ink-900">Reset password</h1>
        {done ? (
          <p className="mt-6 rounded-lg bg-brand-50 px-4 py-3 text-sm text-brand-700">Password updated. Redirecting to sign in…</p>
        ) : (
          <form onSubmit={onSubmit} className="mt-5 space-y-4">
            {error && <ErrorNote>{error}</ErrorNote>}
            {!token && <ErrorNote>This reset link is missing a token.</ErrorNote>}
            <Field label="New password"><Input type="password" minLength={8} required value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
            <Field label="Confirm password"><Input type="password" minLength={8} required value={confirm} onChange={(e) => setConfirm(e.target.value)} /></Field>
            <Button type="submit" loading={loading} className="w-full">Update password</Button>
          </form>
        )}
        <p className="mt-4 text-center text-sm text-ink-500"><Link to="/login" className="text-brand-700 hover:underline">Back to sign in</Link></p>
      </Card>
    </AuthShell>
  );
}

export function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [devLink, setDevLink] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await api.post<{ sent: boolean; resetToken?: string }>('/auth/forgot-password', { email });
      setMessage('If an account exists, a reset link has been sent.');
      if (res.data.resetToken) setDevLink(`/reset-password?token=${res.data.resetToken}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send reset email');
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell>
      <Card className="w-full max-w-md p-6">
        <h1 className="text-xl font-bold text-ink-900">Forgot password</h1>
        {message ? (
          <div className="mt-5 space-y-3">
            <p className="rounded-lg bg-brand-50 px-4 py-3 text-sm text-brand-700">{message}</p>
            {devLink && <Link to={devLink} className="text-sm font-medium text-brand-700 hover:underline">Development shortcut: reset now →</Link>}
          </div>
        ) : (
          <form onSubmit={onSubmit} className="mt-5 space-y-4">
            {error && <ErrorNote>{error}</ErrorNote>}
            <Field label="Email"><Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
            <Button type="submit" loading={loading} className="w-full">Send reset link</Button>
          </form>
        )}
        <p className="mt-4 text-center text-sm text-ink-500"><Link to="/login" className="text-brand-700 hover:underline">Back to sign in</Link></p>
      </Card>
    </AuthShell>
  );
}

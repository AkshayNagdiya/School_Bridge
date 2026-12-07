import { FormEvent, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { authLanding, useAuth } from '../../store/auth';
import { Button, Card, ErrorNote, Field, Input } from '../../components/ui';
import { GraduationCap } from 'lucide-react';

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

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
      <div className="w-full max-w-md">
        <div className="mb-6 text-center">
          <Link to="/" className="inline-flex items-center gap-2">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-700 text-white"><GraduationCap className="h-5 w-5" /></span>
            <span className="text-xl font-semibold text-slate-900">SchoolBridge</span>
          </Link>
          <h1 className="mt-5 text-2xl font-bold text-slate-900">Sign in</h1>
          <p className="mt-1 text-sm text-slate-500">Admin, school and vendor access.</p>
        </div>
        <Card className="p-6">
          <form onSubmit={onSubmit} className="space-y-4">
            {error && <ErrorNote>{error}</ErrorNote>}
            <Field label="Email"><Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" /></Field>
            <Field label="Password"><Input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" /></Field>
            <Button type="submit" loading={loading} className="w-full">Sign in</Button>
            <div className="flex justify-between text-sm">
              <Link to="/forgot-password" className="text-brand-700 hover:underline">Forgot password?</Link>
              <Link to="/application-status" className="text-slate-500 hover:text-brand-700">Track application</Link>
            </div>
          </form>
        </Card>
        <p className="mt-4 text-center text-xs text-slate-400">
          Demo logins: admin@platform.test · school@platform.test · vendor@platform.test (password Admin@12345)
        </p>
      </div>
    </div>
  );
}

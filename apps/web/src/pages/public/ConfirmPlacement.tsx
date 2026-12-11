import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, BadgeCheck, CheckCircle2, Clock, ShieldCheck, XCircle } from 'lucide-react';
import { api } from '../../lib/api';
import { Button, Card, ErrorNote, Spinner } from '../../components/ui';

interface ConfirmInfo {
  candidateName: string;
  vacancyTitle?: string | null;
  schoolName?: string | null;
  confirmed: boolean;
  expired: boolean;
}

export default function ConfirmPlacement() {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const [info, setInfo] = useState<ConfirmInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!token) {
      setError('This confirmation link is missing its token.');
      setLoading(false);
      return;
    }
    api.get<ConfirmInfo>(`/public/placements/confirm?token=${encodeURIComponent(token)}`)
      .then((res) => setInfo(res.data))
      .catch((e) => setError(e instanceof Error ? e.message : 'Could not load this confirmation'))
      .finally(() => setLoading(false));
  }, [token]);

  async function confirm() {
    setBusy(true);
    setError(null);
    try {
      await api.post('/public/placements/confirm', { token });
      setDone(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not confirm this placement');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="container-page py-12 sm:py-16">
      <div className="mx-auto max-w-2xl">
        <div className="text-center">
          <span className="eyebrow justify-center"><BadgeCheck className="h-4 w-4" /> Placement confirmation</span>
          <h1 className="mt-3 font-display text-3xl font-semibold tracking-[-0.02em] text-ink-900 sm:text-4xl">Confirm your placement.</h1>
          <p className="mx-auto mt-3 max-w-md text-sm leading-7 text-ink-500">Confirm that you joined the school so the hiring record stays accurate for both sides.</p>
        </div>

        <Card className="mt-8 overflow-hidden p-0">
          <div className="border-b border-ink-100 bg-paper/70 px-6 py-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-ink-500">
              <ShieldCheck className="h-4 w-4 text-brand-700" /> Secure confirmation link
            </div>
          </div>

          <div className="p-6 sm:p-8">
            {loading ? (
              <div className="flex justify-center py-8"><Spinner /></div>
            ) : error && !info ? (
              <ErrorNote>{error}</ErrorNote>
            ) : info ? (
              <div className="space-y-5">
                {error && <ErrorNote>{error}</ErrorNote>}

                <div className="rounded-2xl border border-ink-100 bg-white p-5">
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-400">{info.schoolName ?? 'School'}</p>
                  <p className="mt-2 font-display text-2xl font-semibold text-ink-900">{info.vacancyTitle ?? 'Teaching role'}</p>
                  <p className="mt-2 text-sm text-ink-500">Candidate: <span className="font-medium text-ink-700">{info.candidateName}</span></p>
                </div>

                {done || info.confirmed ? (
                  <div className="flex items-start gap-3 rounded-xl border border-brand-200 bg-brand-50 p-4 text-sm text-brand-800">
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-brand-700" />
                    <div>
                      <p className="font-semibold">This placement is confirmed.</p>
                      <p className="mt-0.5 text-brand-700/80">Thank you — the school’s hiring record is now complete.</p>
                    </div>
                  </div>
                ) : info.expired ? (
                  <div className="flex items-start gap-3 rounded-xl border border-clay-200 bg-clay-50 p-4 text-sm text-clay-800">
                    <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-clay-600" />
                    <div>
                      <p className="font-semibold">This link has expired.</p>
                      <p className="mt-0.5 text-clay-700/80">Please contact the school for a new confirmation link.</p>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="flex items-start gap-2.5 rounded-xl bg-mist p-4 text-xs leading-6 text-ink-500">
                      <Clock className="mt-1 h-4 w-4 shrink-0 text-ink-400" />
                      By confirming, you verify that you have accepted and joined this role. This action cannot be undone.
                    </div>
                    <Button onClick={confirm} loading={busy} className="w-full" size="lg">Confirm placement <ArrowRight className="h-4 w-4" /></Button>
                  </>
                )}
              </div>
            ) : null}
          </div>
        </Card>

        <p className="mt-6 text-center text-xs text-ink-400">
          Need help? <Link to="/contact" className="font-medium text-brand-700 hover:underline">Contact the SchoolBridge team</Link>
        </p>
      </div>
    </div>
  );
}

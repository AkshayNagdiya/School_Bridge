import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CheckCircle2, XCircle } from 'lucide-react';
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
    <div className="mx-auto max-w-xl px-4 py-12">
      <h1 className="text-2xl font-bold text-slate-900">Confirm your placement</h1>
      <p className="mt-1 text-slate-500">Confirm that you joined the school so the hiring record is accurate.</p>
      <Card className="mt-6 p-6">
        {loading ? (
          <div className="flex justify-center py-6"><Spinner /></div>
        ) : error && !info ? (
          <ErrorNote>{error}</ErrorNote>
        ) : info ? (
          <div className="space-y-4">
            {error && <ErrorNote>{error}</ErrorNote>}
            <div>
              <p className="text-sm text-slate-500">{info.schoolName ?? 'School'}</p>
              <p className="mt-1 text-lg font-semibold text-slate-900">{info.vacancyTitle ?? 'Teaching role'}</p>
              <p className="mt-1 text-sm text-slate-500">Candidate: {info.candidateName}</p>
            </div>
            {done || info.confirmed ? (
              <div className="flex items-start gap-2 rounded-lg bg-emerald-50 p-4 text-sm text-emerald-800">
                <CheckCircle2 className="mt-0.5 h-4 w-4" />
                This placement is confirmed. Thank you.
              </div>
            ) : info.expired ? (
              <div className="flex items-start gap-2 rounded-lg bg-red-50 p-4 text-sm text-red-700">
                <XCircle className="mt-0.5 h-4 w-4" />
                This confirmation link has expired. Please contact the school for a new link.
              </div>
            ) : (
              <>
                <p className="text-sm text-slate-600">By confirming, you verify that you have accepted and joined this role.</p>
                <Button onClick={confirm} loading={busy} className="w-full">Confirm placement</Button>
              </>
            )}
          </div>
        ) : null}
      </Card>
    </div>
  );
}

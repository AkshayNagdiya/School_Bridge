import { FormEvent, useState } from 'react';
import { api } from '../../lib/api';
import { Badge, Button, Card, ErrorNote, Field, Input } from '../../components/ui';
import { fmtDate, fmtDateTime } from '../../lib/format';

interface StatusResult {
  referenceCode: string;
  name: string;
  status: string;
  appliedAt: string;
  interviewAt?: string;
  vacancy?: { title: string; slug: string };
  placement?: { status: string; candidateConfirmed: boolean; declaredAt: string } | null;
  canReportUndeclaredHire?: boolean;
}

export default function ApplicationStatus() {
  const [email, setEmail] = useState('');
  const [referenceCode, setReferenceCode] = useState('');
  const [result, setResult] = useState<StatusResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [reportBusy, setReportBusy] = useState(false);
  const [reportMsg, setReportMsg] = useState<string | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setResult(null);
    setReportMsg(null);
    setLoading(true);
    try {
      const res = await api.post<StatusResult>('/public/applications/status', { email, referenceCode });
      setResult(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No matching application found');
    } finally {
      setLoading(false);
    }
  }

  async function reportHire() {
    setReportBusy(true);
    setReportMsg(null);
    try {
      await api.post('/public/placements/report-hire', { email, referenceCode });
      setReportMsg('Your report was submitted. Our team will review the school’s hiring record.');
    } catch (err) {
      setReportMsg(err instanceof Error ? err.message : 'Could not submit your report');
    } finally {
      setReportBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-xl px-4 py-12">
      <h1 className="text-2xl font-bold text-slate-900">Track your application</h1>
      <p className="mt-1 text-slate-500">Enter the email you applied with and your reference code.</p>

      <Card className="mt-6 p-6">
        <form onSubmit={onSubmit} className="space-y-4">
          {error && <ErrorNote>{error}</ErrorNote>}
          <Field label="Email"><Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
          <Field label="Reference code"><Input required value={referenceCode} onChange={(e) => setReferenceCode(e.target.value)} placeholder="APP-0000000" /></Field>
          <Button type="submit" loading={loading} className="w-full">Check status</Button>
        </form>
      </Card>

      {result && (
        <Card className="mt-6 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-slate-500">{result.vacancy?.title ?? 'Application'}</p>
              <p className="mt-1 font-semibold text-slate-900">{result.name}</p>
            </div>
            <Badge status={result.status}>{result.status.replace(/_/g, ' ')}</Badge>
          </div>
          <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
            <div><dt className="text-slate-400">Reference</dt><dd className="font-medium text-slate-700">{result.referenceCode}</dd></div>
            <div><dt className="text-slate-400">Applied on</dt><dd className="font-medium text-slate-700">{fmtDate(result.appliedAt)}</dd></div>
            {result.interviewAt && (
              <div className="col-span-2"><dt className="text-slate-400">Interview scheduled</dt><dd className="font-medium text-slate-700">{fmtDateTime(result.interviewAt)}</dd></div>
            )}
          </dl>
          {result.placement && (
            <div className="mt-4 rounded-lg bg-slate-50 p-3 text-sm text-slate-600">
              <p className="font-medium text-slate-800">Placement declared by the school</p>
              <p className="mt-1">
                Status: {result.placement.status.replace(/_/g, ' ')} ·{' '}
                {result.placement.candidateConfirmed ? 'Confirmed by you' : 'Awaiting your confirmation'}
              </p>
            </div>
          )}
          {result.canReportUndeclaredHire && (
            <div className="mt-4 border-t border-slate-200 pt-4">
              {reportMsg && <p className="mb-2 text-sm text-slate-600">{reportMsg}</p>}
              <p className="text-sm text-slate-500">Joined a school but your application still shows as not hired?</p>
              <Button variant="secondary" className="mt-2" loading={reportBusy} onClick={reportHire}>Report an undeclared hire</Button>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}

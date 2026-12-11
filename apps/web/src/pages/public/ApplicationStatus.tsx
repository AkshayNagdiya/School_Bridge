import { FormEvent, useState } from 'react';
import { CheckCircle2, Clock, FileSearch, Mail, ShieldCheck } from 'lucide-react';
import { api } from '../../lib/api';
import { Alert, Badge, Button, Card, ErrorNote, Field, Input } from '../../components/ui';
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

const stages = ['APPLIED', 'SHORTLISTED', 'INTERVIEW', 'OFFERED', 'HIRED'];

export default function ApplicationStatus() {
  const [email, setEmail] = useState('');
  const [referenceCode, setReferenceCode] = useState('');
  const [result, setResult] = useState<StatusResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [reportBusy, setReportBusy] = useState(false);
  const [reportMsg, setReportMsg] = useState<string | null>(null);
  const [reportTone, setReportTone] = useState<'success' | 'error'>('success');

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
      setReportTone('success');
      setReportMsg('Your report was submitted. Our team will review the school’s hiring record.');
    } catch (err) {
      setReportTone('error');
      setReportMsg(err instanceof Error ? err.message : 'Could not submit your report');
    } finally {
      setReportBusy(false);
    }
  }

  const currentStage = result ? stages.indexOf(result.status) : -1;

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:py-16">
      <div className="text-center">
        <p className="eyebrow justify-center">Candidate portal</p>
        <h1 className="mt-3 font-display text-3xl font-semibold tracking-[-0.02em] text-ink-900 sm:text-4xl">Track your application.</h1>
        <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-ink-500">Enter the email you applied with and your reference code. Your contact details stay private throughout the process.</p>
      </div>

      <Card className="mt-8 p-6 sm:p-8">
        <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          {error && <div className="sm:col-span-3"><ErrorNote>{error}</ErrorNote></div>}
          <Field label="Email"><Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" /></Field>
          <Field label="Reference code"><Input required value={referenceCode} onChange={(e) => setReferenceCode(e.target.value)} placeholder="APP-0000000" className="font-mono" /></Field>
          <Button type="submit" loading={loading} className="sm:mb-0.5">Check status</Button>
        </form>
      </Card>

      {result && (
        <Card className="mt-6 overflow-hidden">
          <div className="border-b border-ink-100 bg-paper p-6 sm:p-8">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-ink-400">{result.vacancy?.title ?? 'Application'}</p>
                <h2 className="mt-2 font-display text-2xl font-semibold text-ink-900">{result.name}</h2>
                <p className="mt-1 text-sm text-ink-500">Reference {result.referenceCode} · Applied {fmtDate(result.appliedAt)}</p>
              </div>
              <Badge status={result.status} className="w-fit px-3 py-1 text-xs" />
            </div>

            <div className="mt-8 grid grid-cols-5 gap-1.5">
              {stages.map((stage, i) => {
                const reached = i <= currentStage;
                return (
                  <div key={stage} className="text-center">
                    <div className={`mx-auto grid h-8 w-8 place-items-center rounded-full text-[11px] font-bold ${reached ? 'bg-brand-700 text-white' : 'bg-ink-100 text-ink-400'}`}>
                      {reached ? <CheckCircle2 className="h-4 w-4" /> : i + 1}
                    </div>
                    <p className={`mt-2 text-[10px] font-semibold uppercase tracking-wide ${reached ? 'text-ink-700' : 'text-ink-300'}`}>{stage.replace(/_/g, ' ')}</p>
                  </div>
                );
              })}
            </div>
            <div className="relative mt-[-2rem] h-0.5 w-[80%] translate-x-[10%] bg-ink-100">
              <div className="h-full bg-brand-500 transition-all" style={{ width: `${currentStage <= 0 ? 0 : (currentStage / (stages.length - 1)) * 100}%` }} />
            </div>
          </div>

          <div className="space-y-5 p-6 sm:p-8">
            {result.interviewAt && (
              <div className="flex items-start gap-3 rounded-xl border border-marigold-200 bg-marigold-50 p-4">
                <Clock className="mt-0.5 h-5 w-5 text-marigold-700" />
                <div>
                  <p className="text-sm font-semibold text-marigold-800">Interview scheduled</p>
                  <p className="mt-1 text-sm text-marigold-700">{fmtDateTime(result.interviewAt)}</p>
                </div>
              </div>
            )}

            {result.placement ? (
              <div className="rounded-xl border border-brand-200 bg-brand-50 p-4">
                <div className="flex items-start gap-3">
                  <ShieldCheck className="mt-0.5 h-5 w-5 text-brand-700" />
                  <div>
                    <p className="text-sm font-semibold text-brand-900">Placement declared by the school</p>
                    <p className="mt-1 text-sm text-brand-800">{result.placement.status.replace(/_/g, ' ')} · {result.placement.candidateConfirmed ? 'Confirmed by you' : 'Awaiting your confirmation'}</p>
                    {!result.placement.candidateConfirmed && (
                      <p className="mt-2 text-xs text-brand-700">Use the confirmation link sent to your email to verify this placement.</p>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex items-start gap-3 rounded-xl border border-ink-100 bg-paper p-4">
                <Mail className="mt-0.5 h-5 w-5 text-ink-400" />
                <p className="text-sm leading-6 text-ink-500">The school will contact you by email if your application moves forward. You can return here anytime to check progress.</p>
              </div>
            )}

            {result.canReportUndeclaredHire && (
              <div className="border-t border-ink-100 pt-5">
                <div className="flex items-start gap-3">
                  <FileSearch className="mt-0.5 h-5 w-5 text-ink-400" />
                  <div>
                    <p className="text-sm font-semibold text-ink-800">Joined a school but your status is not updated?</p>
                    <p className="mt-1 text-sm leading-6 text-ink-500">Report an undeclared placement so our team can review the hiring record. No contact details are shared publicly.</p>
                    {reportMsg && <div className="mt-3"><Alert tone={reportTone}>{reportMsg}</Alert></div>}
                    <Button variant="secondary" size="sm" className="mt-3" loading={reportBusy} onClick={reportHire}>Report an undeclared hire</Button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </Card>
      )}
    </div>
  );
}

import { FormEvent, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import { api } from '../../lib/api';
import { Button, Card, ErrorNote, Field, Input, Textarea } from '../../components/ui';

export default function Apply() {
  const { slug } = useParams();
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    qualification: '',
    experienceYears: '',
    currentLocation: '',
    coverNote: '',
  });
  const [resume, setResume] = useState<File | null>(null);
  const [consent, setConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ referenceCode: string } | null>(null);

  function update(key: keyof typeof form, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!resume) {
      setError('Please attach your resume (PDF or DOC, max 5 MB).');
      return;
    }
    if (!consent) {
      setError('Please accept the privacy consent to continue.');
      return;
    }
    setSubmitting(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => {
        if (v !== '') fd.append(k, v);
      });
      fd.append('resume', resume);
      fd.append('consent', 'true');
      const res = await api.post<{ referenceCode: string }>(`/public/vacancies/${slug}/apply`, fd);
      setResult(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not submit your application');
    } finally {
      setSubmitting(false);
    }
  }

  if (result) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <Card className="p-8 text-center">
          <CheckCircle2 className="mx-auto h-14 w-14 text-emerald-500" />
          <h1 className="mt-4 text-2xl font-bold text-slate-900">Application submitted</h1>
          <p className="mt-2 text-slate-600">Thank you! The school will review your application and contact you by email.</p>
          <div className="mt-5 rounded-xl bg-slate-50 p-4">
            <p className="text-xs uppercase tracking-wide text-slate-400">Your reference code</p>
            <p className="mt-1 text-xl font-bold tracking-wider text-brand-700">{result.referenceCode}</p>
          </div>
          <p className="mt-3 text-xs text-slate-400">Save this code to check your application status.</p>
          <div className="mt-6 flex justify-center gap-3">
            <Link to="/application-status" className="btn-primary">Track status</Link>
            <Link to="/jobs" className="btn-secondary">Browse more jobs</Link>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <h1 className="text-2xl font-bold text-slate-900">Apply for this role</h1>
      <p className="mt-1 text-slate-500">Fill in your details and attach a resume. It takes about two minutes.</p>

      <Card className="mt-6 p-6">
        <form onSubmit={onSubmit} className="space-y-4">
          {error && <ErrorNote>{error}</ErrorNote>}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Full name"><Input required value={form.name} onChange={(e) => update('name', e.target.value)} /></Field>
            <Field label="Email"><Input type="email" required value={form.email} onChange={(e) => update('email', e.target.value)} /></Field>
            <Field label="Phone"><Input required value={form.phone} onChange={(e) => update('phone', e.target.value)} /></Field>
            <Field label="Highest qualification"><Input value={form.qualification} onChange={(e) => update('qualification', e.target.value)} placeholder="M.Sc, B.Ed…" /></Field>
            <Field label="Experience (years)"><Input type="number" min={0} value={form.experienceYears} onChange={(e) => update('experienceYears', e.target.value)} /></Field>
            <Field label="Current location"><Input value={form.currentLocation} onChange={(e) => update('currentLocation', e.target.value)} /></Field>
          </div>
          <Field label="Cover note (optional)">
            <Textarea rows={4} value={form.coverNote} onChange={(e) => update('coverNote', e.target.value)} placeholder="Why are you a great fit?" />
          </Field>
          <Field label="Resume (PDF or DOC, max 5 MB)">
            <input
              type="file"
              accept=".pdf,.doc,.docx,application/pdf"
              onChange={(e) => setResume(e.target.files?.[0] ?? null)}
              className="block w-full text-sm text-slate-500 file:mr-4 file:rounded-lg file:border-0 file:bg-brand-700 file:px-4 file:py-2 file:text-sm file:font-medium file:text-white hover:file:bg-brand-800"
            />
          </Field>
          <label className="flex items-start gap-2 text-sm text-slate-600">
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1" />
            <span>I consent to my personal data being shared with this school for recruitment purposes and agree to the privacy policy.</span>
          </label>
          <Button type="submit" loading={submitting} className="w-full">Submit application</Button>
        </form>
      </Card>
    </div>
  );
}

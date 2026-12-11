import { FormEvent, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, Check, CheckCircle2, Clock, FileText, Lock, MapPin, ShieldCheck, UploadCloud } from 'lucide-react';
import { api } from '../../lib/api';
import { fmtDate, humanize } from '../../lib/format';
import { Badge, Button, Card, ErrorNote, Field, Input, Textarea } from '../../components/ui';

interface VacancySummary {
  slug: string;
  title: string;
  jobType: string;
  city?: string;
  lastDate: string;
  school?: { name: string } | null;
}

const steps = [
  { n: '01', title: 'Your details' },
  { n: '02', title: 'Experience & resume' },
  { n: '03', title: 'Review & submit' },
];

export default function Apply() {
  const { slug } = useParams();
  const [step, setStep] = useState(1);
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

  const vacancy = useQuery({
    queryKey: ['apply-vacancy', slug],
    queryFn: () => api.get<VacancySummary>(`/public/vacancies/${slug}`),
  });
  const job = vacancy.data?.data;

  function update(key: keyof typeof form, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  function next(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (step === 1) {
      if (!form.name.trim() || !form.email.trim() || !form.phone.trim()) {
        setError('Please complete your name, email, and phone number.');
        return;
      }
      setStep(2);
      return;
    }
    if (step === 2) {
      if (!resume) {
        setError('Please attach your resume (PDF or DOC, max 5 MB).');
        return;
      }
      setStep(3);
      return;
    }
    submit();
  }

  async function submit() {
    if (!consent) {
      setError('Please accept the privacy consent to continue.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => {
        if (v !== '') fd.append(k, v);
      });
      if (resume) fd.append('resume', resume);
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
      <div className="mx-auto max-w-2xl px-4 py-16 sm:px-6">
        <Card className="overflow-hidden">
          <div className="bg-ink-900 px-8 py-10 text-center text-white">
            <CheckCircle2 className="mx-auto h-14 w-14 text-marigold-300" />
            <h1 className="mt-5 font-display text-3xl font-semibold">Application submitted.</h1>
            <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-white/60">The school’s hiring team can now review your application. Keep your reference code safe.</p>
          </div>
          <div className="p-8 text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-ink-400">Your reference code</p>
            <p className="mt-2 rounded-xl bg-paper px-4 py-3 font-mono text-2xl font-bold tracking-[0.12em] text-brand-700">{result.referenceCode}</p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link to="/application-status" className="btn-primary">Track your application</Link>
              <Link to="/jobs" className="btn-secondary">Browse more roles</Link>
            </div>
            <p className="mt-5 text-xs text-ink-400">Use the email you applied with, plus this reference code, to check progress.</p>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
      <Link to={slug ? `/jobs/${slug}` : '/jobs'} className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-500 transition hover:text-brand-700">
        <ArrowLeft className="h-4 w-4" /> Back to role
      </Link>

      <div className="mt-5 grid gap-8 lg:grid-cols-[1fr_340px]">
        <div>
          <p className="eyebrow">Application</p>
          <h1 className="mt-2 font-display text-3xl font-semibold tracking-[-0.02em] text-ink-900 sm:text-4xl">Apply with confidence.</h1>
          <p className="mt-2 text-sm leading-6 text-ink-500">Three short steps. No account needed. Your details are only shared with this school’s hiring team.</p>

          <div className="mt-7 grid grid-cols-3 gap-2">
            {steps.map((s, i) => {
              const active = step === i + 1;
              const done = step > i + 1;
              return (
                <div key={s.n} className={`rounded-xl border p-3 transition ${active ? 'border-brand-300 bg-brand-50' : done ? 'border-brand-100 bg-white' : 'border-ink-100 bg-white/60'}`}>
                  <div className="flex items-center gap-2">
                    <span className={`grid h-6 w-6 place-items-center rounded-full text-[11px] font-bold ${done ? 'bg-brand-700 text-white' : active ? 'bg-brand-700 text-white' : 'bg-ink-100 text-ink-500'}`}>
                      {done ? <Check className="h-3.5 w-3.5" /> : s.n}
                    </span>
                    <span className={`text-[11px] font-semibold ${active || done ? 'text-ink-800' : 'text-ink-400'}`}>{s.title}</span>
                  </div>
                </div>
              );
            })}
          </div>

          <Card className="mt-5 p-6 sm:p-8">
            <form onSubmit={next} className="space-y-5">
              {error && <ErrorNote>{error}</ErrorNote>}

              {step === 1 && (
                <div className="animate-fade-in space-y-5">
                  <div>
                    <h2 className="font-display text-xl font-semibold text-ink-900">Tell us about yourself</h2>
                    <p className="mt-1 text-sm text-ink-500">These details help the school contact you if you are shortlisted.</p>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Full name"><Input required value={form.name} onChange={(e) => update('name', e.target.value)} placeholder="Your full name" /></Field>
                    <Field label="Email"><Input type="email" required value={form.email} onChange={(e) => update('email', e.target.value)} placeholder="you@example.com" /></Field>
                    <Field label="Phone"><Input required value={form.phone} onChange={(e) => update('phone', e.target.value)} placeholder="+91" /></Field>
                    <Field label="Current location"><Input value={form.currentLocation} onChange={(e) => update('currentLocation', e.target.value)} placeholder="City" /></Field>
                  </div>
                </div>
              )}

              {step === 2 && (
                <div className="animate-fade-in space-y-5">
                  <div>
                    <h2 className="font-display text-xl font-semibold text-ink-900">Experience and resume</h2>
                    <p className="mt-1 text-sm text-ink-500">A clear resume helps schools assess your fit faster.</p>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Highest qualification"><Input value={form.qualification} onChange={(e) => update('qualification', e.target.value)} placeholder="M.Sc, B.Ed" /></Field>
                    <Field label="Experience (years)"><Input type="number" min={0} value={form.experienceYears} onChange={(e) => update('experienceYears', e.target.value)} /></Field>
                  </div>
                  <Field label="Cover note (optional)" hint="Keep it short and specific. Contact details are not needed here.">
                    <Textarea rows={5} value={form.coverNote} onChange={(e) => update('coverNote', e.target.value)} placeholder="Why are you a strong fit for this role?" />
                  </Field>
                  <div>
                    <label className="label">Resume (PDF or DOC, max 5 MB)</label>
                    <label className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed px-6 py-9 text-center transition ${resume ? 'border-brand-300 bg-brand-50/50' : 'border-ink-200 bg-paper hover:border-brand-300 hover:bg-brand-50/30'}`}>
                      <span className={`grid h-11 w-11 place-items-center rounded-xl ${resume ? 'bg-brand-700 text-white' : 'bg-white text-brand-700 shadow-soft'}`}>
                        {resume ? <FileText className="h-5 w-5" /> : <UploadCloud className="h-5 w-5" />}
                      </span>
                      <span className="mt-3 text-sm font-semibold text-ink-800">{resume ? resume.name : 'Click to upload your resume'}</span>
                      <span className="mt-1 text-xs text-ink-400">{resume ? `${(resume.size / 1024 / 1024).toFixed(2)} MB · ready to submit` : 'PDF, DOC, or DOCX up to 5 MB'}</span>
                      <input type="file" accept=".pdf,.doc,.docx,application/pdf" onChange={(e) => setResume(e.target.files?.[0] ?? null)} className="sr-only" />
                    </label>
                  </div>
                </div>
              )}

              {step === 3 && (
                <div className="animate-fade-in space-y-5">
                  <div>
                    <h2 className="font-display text-xl font-semibold text-ink-900">Review your application</h2>
                    <p className="mt-1 text-sm text-ink-500">Check the details below before submitting.</p>
                  </div>
                  <div className="grid gap-3 rounded-2xl border border-ink-100 bg-paper p-5 sm:grid-cols-2">
                    {[
                      ['Name', form.name],
                      ['Email', form.email],
                      ['Phone', form.phone],
                      ['Location', form.currentLocation || '—'],
                      ['Qualification', form.qualification || '—'],
                      ['Experience', form.experienceYears ? `${form.experienceYears} years` : '—'],
                      ['Resume', resume?.name ?? 'Not attached'],
                    ].map(([label, value]) => (
                      <div key={label}>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-400">{label}</p>
                        <p className="mt-1 break-words text-sm font-medium text-ink-800">{value}</p>
                      </div>
                    ))}
                  </div>
                  {form.coverNote && (
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-400">Cover note</p>
                      <p className="mt-2 whitespace-pre-line rounded-xl border border-ink-100 bg-white p-4 text-sm leading-6 text-ink-600">{form.coverNote}</p>
                    </div>
                  )}
                  <label className="flex items-start gap-3 rounded-xl border border-ink-100 bg-white p-4 text-sm leading-6 text-ink-600">
                    <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1 h-4 w-4 rounded border-ink-300 text-brand-700 focus:ring-brand-200" />
                    <span>I consent to my personal data being shared with this school for recruitment purposes and agree to the privacy policy.</span>
                  </label>
                </div>
              )}

              <div className="flex flex-col-reverse gap-2 border-t border-ink-100 pt-5 sm:flex-row sm:justify-between">
                {step > 1 ? (
                  <Button type="button" variant="secondary" onClick={() => { setError(null); setStep(step - 1); }}><ArrowLeft className="h-4 w-4" /> Back</Button>
                ) : <span />}
                <Button type="submit" loading={submitting} className="sm:min-w-44">
                  {step === 3 ? 'Submit application' : 'Continue'} {step < 3 && <ArrowRight className="h-4 w-4" />}
                </Button>
              </div>
            </form>
          </Card>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <Card className="overflow-hidden">
            <div className="bg-ink-900 p-5 text-white">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-white/40">Applying for</p>
              <h2 className="mt-2 font-display text-xl font-semibold">{job?.title ?? 'School role'}</h2>
              <p className="mt-1 text-sm text-white/55">{job?.school?.name ?? 'Verified school'}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                {job && <Badge className="bg-white/10 text-white">{humanize(job.jobType)}</Badge>}
                {job?.city && <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-semibold text-white/75"><MapPin className="h-3 w-3" /> {job.city}</span>}
              </div>
            </div>
            <div className="space-y-3 p-5 text-sm text-ink-600">
              {job && <p className="flex items-center gap-2"><Clock className="h-4 w-4 text-ink-400" /> Apply by {fmtDate(job.lastDate)}</p>}
              <p className="flex items-start gap-2"><Lock className="mt-0.5 h-4 w-4 text-brand-700" /> Your contact details stay protected until the school reaches the contact stage.</p>
              <p className="flex items-start gap-2"><ShieldCheck className="mt-0.5 h-4 w-4 text-brand-700" /> Every hiring action is recorded for accountability.</p>
            </div>
          </Card>
          <div className="rounded-2xl border border-marigold-200 bg-marigold-50 p-4 text-xs leading-6 text-marigold-800">
            <strong className="font-semibold">A note on contact details:</strong> share your experience, not your email or phone in the cover note. The school receives your contact details through the application record.
          </div>
        </aside>
      </div>
    </div>
  );
}

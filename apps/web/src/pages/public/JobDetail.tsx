import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Bookmark,
  Briefcase,
  Building2,
  CalendarDays,
  Check,
  Clock,
  GraduationCap,
  MapPin,
  Share2,
  ShieldCheck,
  Users,
  Wallet,
} from 'lucide-react';
import { api, type PublicVacancy } from '../../lib/api';
import { fmtDate, humanize, relativeDays } from '../../lib/format';
import { Button, Card, DataState } from '../../components/ui';

interface VacancyDetail {
  slug: string;
  title: string;
  department?: string;
  subject?: string;
  jobType: string;
  qualification?: string;
  experienceMin?: number;
  experienceMax?: number;
  salaryMin?: number | null;
  salaryMax?: number | null;
  showSalary: boolean;
  openings: number;
  city?: string;
  state?: string;
  description: string;
  responsibilities: string[];
  lastDate: string;
  publishedAt?: string;
  applicationsCount: number;
  school?: { id: string; name: string; logoUrl?: string; city?: string; address?: any } | null;
}

export default function JobDetail() {
  const { slug } = useParams();
  const [saved, setSaved] = useState(false);
  const [copied, setCopied] = useState(false);

  const { data, isLoading, error } = useQuery({
    queryKey: ['public-job', slug],
    queryFn: () => api.get<VacancyDetail>(`/public/vacancies/${slug}`),
  });
  const similar = useQuery({
    queryKey: ['similar-jobs', slug],
    queryFn: () => api.get<PublicVacancy[]>('/public/vacancies?limit=4'),
  });
  const job = data?.data;
  const related = (similar.data?.data ?? []).filter((vacancy) => vacancy.slug !== slug).slice(0, 3);

  useEffect(() => {
    if (!slug) return;
    try {
      const all = JSON.parse(localStorage.getItem('schoolbridge:saved-jobs') ?? '[]') as string[];
      setSaved(all.includes(slug));
    } catch {
      setSaved(false);
    }
  }, [slug]);

  function toggleSave() {
    if (!slug) return;
    try {
      const all = JSON.parse(localStorage.getItem('schoolbridge:saved-jobs') ?? '[]') as string[];
      const next = all.includes(slug) ? all.filter((savedSlug) => savedSlug !== slug) : [...all, slug];
      localStorage.setItem('schoolbridge:saved-jobs', JSON.stringify(next));
      setSaved(next.includes(slug));
    } catch {
      setSaved((value) => !value);
    }
  }

  async function share() {
    const url = window.location.href;
    try {
      if (navigator.share) await navigator.share({ title: job?.title, url });
      else {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1800);
      }
    } catch {
      // Sharing was cancelled or is unavailable.
    }
  }

  return (
    <div className="bg-canvas">
      <div className="border-b border-line bg-surface">
        <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6 lg:px-8">
          <Link to="/jobs" className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted transition hover:text-brand-600">
            <ArrowLeft className="h-4 w-4" /> Back to all jobs
          </Link>
        </div>
      </div>

      <DataState loading={isLoading} error={error}>
        {job && (
          <>
            <section className="relative overflow-hidden border-b border-line">
              <div className="pointer-events-none absolute inset-0 bg-grid opacity-35 [mask-image:linear-gradient(to_bottom,black,transparent_90%)]" />
              <div className="pointer-events-none absolute -right-40 top-0 h-96 w-96 rounded-full bg-brand-200/35 blur-[110px]" />
              <div className="pointer-events-none absolute -left-32 top-24 h-80 w-80 rounded-full bg-marigold-200/25 blur-[100px]" />

              <div className="relative mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
                <div className="max-w-4xl">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex rounded-full bg-marigold-50 px-2.5 py-1 text-[11px] font-bold text-marigold-700">{humanize(job.jobType)}</span>
                    {job.department && <span className="inline-flex rounded-full bg-brand-50 px-2.5 py-1 text-[11px] font-bold text-brand-700">{job.department}</span>}
                    {job.subject && <span className="inline-flex rounded-full bg-ink-100 px-2.5 py-1 text-[11px] font-semibold text-ink-600">{job.subject}</span>}
                    <span className="text-xs font-bold text-marigold-700">{relativeDays(job.lastDate)}</span>
                  </div>

                  <h1 className="mt-4 display-lg text-body">{job.title}</h1>

                  <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted">
                    <span className="inline-flex items-center gap-2"><Building2 className="h-4 w-4 text-brand-600" /> {job.school?.name ?? 'Verified school'}</span>
                    <span className="inline-flex items-center gap-2"><MapPin className="h-4 w-4 text-brand-600" /> {job.city ?? 'India'}{job.state ? `, ${job.state}` : ''}</span>
                    <span className="inline-flex items-center gap-2"><Users className="h-4 w-4 text-brand-600" /> {job.openings} opening{job.openings === 1 ? '' : 's'}</span>
                    <span className="inline-flex items-center gap-2"><Clock className="h-4 w-4 text-brand-600" /> Apply by {fmtDate(job.lastDate)}</span>
                  </div>

                  <div className="mt-6 flex flex-wrap items-center gap-3">
                    {job.showSalary && (job.salaryMin || job.salaryMax) && (
                      <span className="inline-flex items-center gap-2 rounded-xl border border-line bg-surface px-4 py-2.5 text-sm font-bold text-body shadow-soft">
                        <Wallet className="h-4 w-4 text-success-600" /> ₹{job.salaryMin?.toLocaleString('en-IN') ?? '—'} – ₹{job.salaryMax?.toLocaleString('en-IN') ?? '—'} per month
                      </span>
                    )}
                    <Button variant="secondary" onClick={toggleSave} aria-pressed={saved}>
                      <Bookmark className={`h-4 w-4 ${saved ? 'fill-current text-brand-600' : ''}`} /> {saved ? 'Saved' : 'Save'}
                    </Button>
                    <Button variant="secondary" onClick={share}>
                      {copied ? <Check className="h-4 w-4 text-success-600" /> : <Share2 className="h-4 w-4" />} {copied ? 'Copied' : 'Share'}
                    </Button>
                    <Link to={`/jobs/${job.slug}/apply`} className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-brand-700">
                      Apply now <ArrowRight className="h-4 w-4" />
                    </Link>
                  </div>
                </div>
              </div>
            </section>

            <div className="mx-auto grid max-w-7xl gap-6 px-4 pb-28 pt-8 sm:px-6 lg:grid-cols-[1fr_340px] lg:px-8 lg:pb-10 lg:pt-10">
              <div className="space-y-5">
                <Card className="p-6 sm:p-8">
                  <h2 className="font-display text-2xl font-bold text-body">About the role</h2>
                  <p className="mt-4 whitespace-pre-line text-sm leading-7 text-muted">{job.description}</p>

                  {job.responsibilities?.length > 0 && (
                    <>
                      <h3 className="mt-8 font-bold text-body">What you will do</h3>
                      <ul className="mt-3 grid gap-2.5 sm:grid-cols-2">
                        {job.responsibilities.map((responsibility, index) => (
                          <li key={index} className="flex items-start gap-2.5 rounded-xl bg-canvas p-3 text-sm leading-6 text-muted">
                            <Check className="mt-0.5 h-4 w-4 shrink-0 text-success-600" /> {responsibility}
                          </li>
                        ))}
                      </ul>
                    </>
                  )}

                  <h3 className="mt-8 font-bold text-body">Requirements</h3>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <div className="rounded-xl border border-line p-4">
                      <GraduationCap className="h-4 w-4 text-brand-600" />
                      <p className="mt-2 text-xs font-semibold text-muted">Qualification</p>
                      <p className="mt-1 text-sm font-bold text-body">{job.qualification ?? 'As per school norms'}</p>
                    </div>
                    <div className="rounded-xl border border-line p-4">
                      <Briefcase className="h-4 w-4 text-brand-600" />
                      <p className="mt-2 text-xs font-semibold text-muted">Experience</p>
                      <p className="mt-1 text-sm font-bold text-body">{job.experienceMin ?? 0}–{job.experienceMax ?? 'any'} years</p>
                    </div>
                  </div>
                </Card>

                <Card className="p-6 sm:p-8">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="h-5 w-5 text-success-600" />
                    <h2 className="font-display text-2xl font-bold text-body">A transparent hiring process</h2>
                  </div>
                  <p className="mt-3 text-sm leading-6 text-muted">Your contact details stay protected until the school reaches the contact stage. Every offer and placement is recorded on the platform.</p>
                  <div className="mt-6 grid gap-3 sm:grid-cols-5">
                    {['Apply', 'Shortlist', 'Interview', 'Offer', 'Confirm'].map((step, index) => (
                      <div key={step} className="relative rounded-xl border border-line bg-canvas p-3">
                        <span className="font-display text-lg font-bold text-brand-600">0{index + 1}</span>
                        <p className="mt-1 text-xs font-bold text-body">{step}</p>
                        {index < 4 && <ArrowRight className="absolute -right-2.5 top-1/2 hidden h-4 w-4 -translate-y-1/2 text-muted sm:block" />}
                      </div>
                    ))}
                  </div>
                </Card>

                {related.length > 0 && (
                  <Card className="p-6 sm:p-8">
                    <div className="flex items-center justify-between">
                      <h2 className="font-display text-2xl font-bold text-body">Similar roles</h2>
                      <Link to="/jobs" className="link-arrow">All jobs <ArrowRight className="h-4 w-4" /></Link>
                    </div>
                    <div className="mt-5 grid gap-3 sm:grid-cols-3">
                      {related.map((role) => (
                        <Link key={role.slug} to={`/jobs/${role.slug}`} className="group rounded-xl border border-line p-4 transition hover:border-brand-200 hover:bg-brand-50/30">
                          <p className="text-xs text-muted">{role.school?.name ?? 'School'}</p>
                          <p className="mt-1 text-sm font-bold text-body group-hover:text-brand-600">{role.title}</p>
                          <p className="mt-2 inline-flex items-center gap-1 text-xs text-muted"><MapPin className="h-3 w-3" /> {role.city ?? 'India'}</p>
                        </Link>
                      ))}
                    </div>
                  </Card>
                )}
              </div>

              <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
                <Card className="overflow-hidden">
                  <div className="bg-ink-900 p-5 text-white">
                    <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-white/40">Ready to apply?</p>
                    <p className="mt-1.5 font-display text-xl font-bold">One application. No account needed.</p>
                    <p className="mt-2 text-xs leading-5 text-white/50">Your resume goes directly to the school's hiring team.</p>
                  </div>
                  <div className="p-5">
                    <Link to={`/jobs/${job.slug}/apply`} className="btn-primary w-full">Apply for this role <ArrowRight className="h-4 w-4" /></Link>
                    <div className="mt-3 flex items-center justify-center gap-1.5 text-[11px] text-muted">
                      <ShieldCheck className="h-3.5 w-3.5 text-success-600" /> Contact details are protected by default
                    </div>
                  </div>
                </Card>

                <Card className="p-5">
                  <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-muted">About the school</p>
                  <div className="mt-3 flex items-center gap-3">
                    <span className="grid h-12 w-12 place-items-center rounded-xl bg-brand-50 text-sm font-bold text-brand-700">
                      {(job.school?.name ?? 'School').slice(0, 2).toUpperCase()}
                    </span>
                    <div>
                      <p className="font-bold text-body">{job.school?.name ?? 'Verified school'}</p>
                      <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-success-700"><BadgeCheck className="h-3.5 w-3.5" /> Verified on SchoolBridge</p>
                    </div>
                  </div>
                  <p className="mt-4 text-sm leading-6 text-muted">{job.school?.city ? `Based in ${job.school.city}. ` : ''}This school uses SchoolBridge for transparent hiring and placement records.</p>
                </Card>

                <Card className="p-5">
                  <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-muted">Already applied?</p>
                  <Link to="/application-status" className="mt-2 inline-flex items-center gap-1.5 text-sm font-bold text-brand-600 hover:underline">
                    Track your application <ArrowRight className="h-4 w-4" />
                  </Link>
                  <div className="mt-4 flex items-center gap-2 border-t border-line pt-4 text-xs text-muted">
                    <CalendarDays className="h-4 w-4" /> Posted {job.publishedAt ? fmtDate(job.publishedAt) : 'recently'}
                  </div>
                </Card>
              </aside>
            </div>

            <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 px-4 py-3 shadow-[0_-12px_40px_-20px_rgba(11,20,55,0.35)] backdrop-blur-xl lg:hidden print:hidden">
              <div className="mx-auto flex max-w-3xl items-center gap-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-body">{job.title}</p>
                  <p className="truncate text-xs text-muted">{job.school?.name ?? 'Verified school'} · {job.city ?? 'India'}</p>
                </div>
                <Link to={`/jobs/${job.slug}/apply`} className="btn-primary shrink-0">Apply now <ArrowRight className="h-4 w-4" /></Link>
              </div>
            </div>
          </>
        )}
      </DataState>
    </div>
  );
}

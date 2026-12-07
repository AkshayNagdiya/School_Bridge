import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Building2, Clock, MapPin, Users } from 'lucide-react';
import { api } from '../../lib/api';
import { fmtDate, humanize, relativeDays } from '../../lib/format';
import { Badge, Button, DataState } from '../../components/ui';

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
  const { data, isLoading, error } = useQuery({
    queryKey: ['public-job', slug],
    queryFn: () => api.get<VacancyDetail>(`/public/vacancies/${slug}`),
  });
  const job = data?.data;

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <Link to="/jobs" className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-brand-700">
        <ArrowLeft className="h-4 w-4" /> Back to jobs
      </Link>

      <DataState loading={isLoading} error={error}>
        {job && (
          <div className="mt-5 grid gap-6 lg:grid-cols-[1fr_300px]">
            <div>
              <div className="card p-6">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge status="PUBLISHED">{humanize(job.jobType)}</Badge>
                  {job.department && <Badge>{job.department}</Badge>}
                  <span className="text-xs text-amber-600">{relativeDays(job.lastDate)}</span>
                </div>
                <h1 className="mt-3 text-2xl font-bold text-slate-900">{job.title}</h1>
                <p className="mt-1 inline-flex items-center gap-1.5 text-slate-500">
                  <Building2 className="h-4 w-4" /> {job.school?.name ?? 'School'}
                </p>
                <div className="mt-4 flex flex-wrap gap-4 text-sm text-slate-600">
                  <span className="inline-flex items-center gap-1.5"><MapPin className="h-4 w-4 text-slate-400" /> {job.city ?? '—'}{job.state ? `, ${job.state}` : ''}</span>
                  <span className="inline-flex items-center gap-1.5"><Users className="h-4 w-4 text-slate-400" /> {job.openings} opening(s)</span>
                  <span className="inline-flex items-center gap-1.5"><Clock className="h-4 w-4 text-slate-400" /> Apply by {fmtDate(job.lastDate)}</span>
                </div>
                {job.showSalary && (job.salaryMin || job.salaryMax) && (
                  <p className="mt-4 rounded-lg bg-brand-50 px-4 py-3 text-sm font-medium text-brand-800">
                    ₹{job.salaryMin?.toLocaleString('en-IN') ?? '—'} – ₹{job.salaryMax?.toLocaleString('en-IN') ?? '—'} per month
                  </p>
                )}
              </div>

              <div className="card mt-5 p-6">
                <h2 className="font-semibold text-slate-900">About the role</h2>
                <p className="mt-2 whitespace-pre-line text-sm leading-6 text-slate-600">{job.description}</p>

                {job.responsibilities?.length > 0 && (
                  <>
                    <h3 className="mt-6 font-semibold text-slate-900">Responsibilities</h3>
                    <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-600">
                      {job.responsibilities.map((r, i) => (
                        <li key={i}>{r}</li>
                      ))}
                    </ul>
                  </>
                )}

                <h3 className="mt-6 font-semibold text-slate-900">Requirements</h3>
                <ul className="mt-2 space-y-1 text-sm text-slate-600">
                  <li>Qualification: {job.qualification ?? 'As per school norms'}</li>
                  <li>Experience: {job.experienceMin ?? 0}–{job.experienceMax ?? 'any'} years</li>
                </ul>
              </div>
            </div>

            <aside className="space-y-4">
              <div className="card p-5">
                <p className="text-sm text-slate-500">Ready to apply?</p>
                <Link to={`/jobs/${job.slug}/apply`} className="btn-primary mt-3 w-full">Apply now</Link>
                <p className="mt-2 text-center text-xs text-slate-400">No account required</p>
              </div>
              <div className="card p-5">
                <p className="text-sm font-semibold text-slate-800">About the school</p>
                <p className="mt-2 text-sm text-slate-600">{job.school?.name}</p>
                <p className="mt-1 text-sm text-slate-500">{job.school?.city ?? ''}</p>
              </div>
              <div className="card p-5">
                <p className="text-sm text-slate-500">Already applied?</p>
                <Link to="/application-status" className="mt-2 block text-sm font-medium text-brand-700 hover:underline">
                  Track your application →
                </Link>
              </div>
            </aside>
          </div>
        )}
      </DataState>
    </div>
  );
}

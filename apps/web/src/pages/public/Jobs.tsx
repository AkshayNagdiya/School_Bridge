import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { MapPin, Search, Briefcase, Clock } from 'lucide-react';
import { api, buildQuery, type PublicVacancy } from '../../lib/api';
import { fmtDate, humanize, relativeDays } from '../../lib/format';
import { Button, Card, DataState, Input, Pagination, Select } from '../../components/ui';
import type { Meta } from '../../lib/types';

export default function Jobs() {
  const [q, setQ] = useState('');
  const [city, setCity] = useState('');
  const [jobType, setJobType] = useState('');
  const [page, setPage] = useState(1);

  const { data, isLoading, error } = useQuery({
    queryKey: ['public-jobs', q, city, jobType, page],
    queryFn: () =>
      api.get<PublicVacancy[]>(`/public/vacancies${buildQuery({ q, city, jobType, page, limit: 9 })}`),
  });

  const rows = data?.data ?? [];
  const meta = (data?.meta ?? { page: 1, limit: 9, total: 0 }) as Meta;

  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold text-slate-900">Open school jobs</h1>
        <p className="text-slate-500">Teaching, sports, administration and more. Apply as a guest — no account needed.</p>
      </div>

      <Card className="mt-6 p-4">
        <form
          className="grid gap-3 md:grid-cols-[1fr_200px_200px_auto]"
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
          }}
        >
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <Input className="pl-9" placeholder="Search by title, subject or keyword" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <Input placeholder="City" value={city} onChange={(e) => setCity(e.target.value)} />
          <Select value={jobType} onChange={(e) => setJobType(e.target.value)}>
            <option value="">All job types</option>
            <option value="FULL_TIME">Full time</option>
            <option value="PART_TIME">Part time</option>
            <option value="CONTRACT">Contract</option>
            <option value="VISITING">Visiting</option>
          </Select>
          <Button type="submit">Search</Button>
        </form>
      </Card>

      <div className="mt-6">
        <DataState loading={isLoading} error={error} isEmpty={!isLoading && rows.length === 0} emptyText="No vacancies match your search">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {rows.map((v) => (
              <Link key={v.slug} to={`/jobs/${v.slug}`} className="card flex flex-col p-5 transition hover:-translate-y-0.5 hover:shadow-md">
                <div className="flex items-center justify-between">
                  <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-medium text-brand-700">{humanize(v.jobType)}</span>
                  <span className="text-xs text-amber-600">{relativeDays(v.lastDate)}</span>
                </div>
                <h3 className="mt-3 text-lg font-semibold text-slate-900">{v.title}</h3>
                <p className="mt-1 text-sm text-slate-500">{v.school?.name ?? 'School'}</p>
                <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" /> {v.city ?? '—'}</span>
                  <span className="inline-flex items-center gap-1"><Briefcase className="h-3.5 w-3.5" /> {v.openings} opening(s)</span>
                  <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5" /> {fmtDate(v.lastDate)}</span>
                </div>
                {v.showSalary && (v.salaryMin || v.salaryMax) && (
                  <p className="mt-3 text-sm font-medium text-slate-700">
                    ₹{v.salaryMin?.toLocaleString('en-IN') ?? '—'} – ₹{v.salaryMax?.toLocaleString('en-IN') ?? '—'} / month
                  </p>
                )}
                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-sm">
                  <span className="text-slate-400">{v.applicationsCount} applicants</span>
                  <span className="font-medium text-brand-700">View & apply →</span>
                </div>
              </Link>
            ))}
          </div>
          <Pagination page={page} total={meta.total} limit={meta.limit} onChange={setPage} />
        </DataState>
      </div>
    </div>
  );
}

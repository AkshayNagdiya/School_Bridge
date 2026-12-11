import { FormEvent, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Bookmark, Briefcase, Clock, MapPin, Search, SlidersHorizontal, Users, X } from 'lucide-react';
import { api, type PublicVacancy } from '../../lib/api';
import { fmtDate, humanize, relativeDays } from '../../lib/format';
import { Badge, Button, DataState, Input, Pagination, Select } from '../../components/ui';
import type { Meta } from '../../lib/types';
import { useI18n } from '../../lib/i18n';

const SAVED_KEY = 'schoolbridge:saved-jobs';

function readSaved(): string[] {
  try {
    return JSON.parse(localStorage.getItem(SAVED_KEY) ?? '[]');
  } catch {
    return [];
  }
}

export default function Jobs() {
  const [params, setParams] = useSearchParams();
  const { t } = useI18n();
  const [q, setQ] = useState(params.get('q') ?? '');
  const [city, setCity] = useState(params.get('city') ?? '');
  const [subject, setSubject] = useState(params.get('subject') ?? '');
  const [jobType, setJobType] = useState(params.get('jobType') ?? '');
  const [experience, setExperience] = useState(params.get('experience') ?? '');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [saved, setSaved] = useState<string[]>(readSaved);
  const page = Number(params.get('page') ?? 1);

  useEffect(() => {
    setQ(params.get('q') ?? '');
    setCity(params.get('city') ?? '');
    setSubject(params.get('subject') ?? '');
    setJobType(params.get('jobType') ?? '');
    setExperience(params.get('experience') ?? '');
  }, [params]);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['public-jobs', params.toString()],
    queryFn: () => api.get<PublicVacancy[]>(`/public/vacancies?${params.toString()}&limit=9`),
  });

  const rows = data?.data ?? [];
  const meta = (data?.meta ?? { page: 1, limit: 9, total: 0 }) as Meta;

  const activeFilters = [
    { key: 'q', label: q, clear: () => setQ('') },
    { key: 'city', label: city, clear: () => setCity('') },
    { key: 'subject', label: subject, clear: () => setSubject('') },
    { key: 'jobType', label: jobType ? humanize(jobType) : '', clear: () => setJobType('') },
    { key: 'experience', label: experience ? `${experience} years experience` : '', clear: () => setExperience('') },
  ].filter((filter) => filter.label);

  function pushFilters(nextPage = 1) {
    const next = new URLSearchParams();
    if (q.trim()) next.set('q', q.trim());
    if (city.trim()) next.set('city', city.trim());
    if (subject.trim()) next.set('subject', subject.trim());
    if (jobType) next.set('jobType', jobType);
    if (experience) next.set('experience', experience);
    if (nextPage > 1) next.set('page', String(nextPage));
    setParams(next);
    setFiltersOpen(false);
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    pushFilters();
  }

  function clearFilter(key: string, clear: () => void) {
    clear();
    const next = new URLSearchParams(params);
    next.delete(key);
    next.delete('page');
    setParams(next);
  }

  function clearAll() {
    setQ('');
    setCity('');
    setSubject('');
    setJobType('');
    setExperience('');
    setParams({});
  }

  function toggleSaved(slug: string) {
    setSaved((current) => {
      const next = current.includes(slug) ? current.filter((savedSlug) => savedSlug !== slug) : [...current, slug];
      localStorage.setItem(SAVED_KEY, JSON.stringify(next));
      return next;
    });
  }

  return (
    <div>
      <section className="relative overflow-hidden border-b border-line">
        <div className="pointer-events-none absolute inset-0 bg-grid opacity-35 [mask-image:linear-gradient(to_bottom,black,transparent_90%)]" />
        <div className="pointer-events-none absolute -right-40 top-0 h-96 w-96 rounded-full bg-brand-200/35 blur-[110px]" />
        <div className="pointer-events-none absolute -left-32 top-24 h-80 w-80 rounded-full bg-marigold-200/30 blur-[100px]" />

        <div className="relative mx-auto max-w-7xl px-4 pb-10 pt-12 sm:px-6 sm:pt-16 lg:px-8 lg:pb-14 lg:pt-20">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <span className="inline-flex items-center gap-2.5 rounded-full border border-line bg-surface px-3 py-1.5 text-[11px] font-bold text-muted shadow-soft">
              <span className="h-1.5 w-1.5 rounded-full bg-success-500" />
              {t('jobs.eyebrow')}
            </span>
            <span className="inline-flex items-center gap-2 text-xs font-semibold text-muted">
              <Briefcase className="h-4 w-4 text-brand-600" />
              {isLoading ? 'Loading roles' : `${meta.total} open role${meta.total === 1 ? '' : 's'}`}
            </span>
          </div>

          <div className="mt-5 grid gap-6 lg:grid-cols-[1.25fr_0.75fr] lg:items-end">
            <div className="max-w-3xl">
              <h1 className="display-xl text-body">
                {t('jobs.heroA')}{' '}
                <span className="relative inline-block text-brand-600">
                  {t('jobs.heroB')}
                  <svg className="absolute -bottom-1 left-0 h-2.5 w-full text-marigold-400" viewBox="0 0 200 12" preserveAspectRatio="none" aria-hidden="true">
                    <path d="M2 8C50 2 140 1 198 7" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
                  </svg>
                </span>
              </h1>
              <p className="mt-5 max-w-2xl text-base leading-7 text-muted">{t('jobs.sub')}</p>
            </div>
            <div className="flex items-center gap-4 rounded-2xl border border-line bg-surface p-5 shadow-soft">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-brand-50 text-brand-600">
                <Users className="h-5 w-5" />
              </span>
              <div>
                <p className="font-display text-3xl font-bold text-body">{isLoading ? '—' : meta.total}</p>
                <p className="text-xs font-semibold text-muted">verified roles accepting applications</p>
              </div>
            </div>
          </div>

          <div className="mt-8 rounded-2xl border border-line bg-surface p-2 shadow-lift">
            <form onSubmit={onSubmit} className="grid gap-2 lg:grid-cols-[1.3fr_0.7fr_0.7fr_auto]">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                <Input className="border-0 pl-10 shadow-none focus:ring-0" placeholder="Search by title, subject, or keyword" value={q} onChange={(e) => setQ(e.target.value)} />
              </div>
              <Input className="border-0 shadow-none focus:ring-0" placeholder="City" value={city} onChange={(e) => setCity(e.target.value)} />
              <Select className="border-0 shadow-none focus:ring-0" value={jobType} onChange={(e) => setJobType(e.target.value)}>
                <option value="">All job types</option>
                <option value="FULL_TIME">Full time</option>
                <option value="PART_TIME">Part time</option>
                <option value="CONTRACT">Contract</option>
                <option value="VISITING">Visiting</option>
              </Select>
              <div className="flex gap-2">
                <Button type="submit" className="flex-1 lg:flex-none">Search</Button>
                <Button type="button" variant="secondary" className="lg:hidden" onClick={() => setFiltersOpen((value) => !value)} aria-label="More filters" aria-expanded={filtersOpen}>
                  <SlidersHorizontal className="h-4 w-4" />
                </Button>
              </div>
            </form>

            <div className={`mt-2 grid gap-2 border-t border-line px-1 pt-3 sm:grid-cols-2 ${filtersOpen ? '' : 'hidden'}`}>
              <Input placeholder="Subject or department" value={subject} onChange={(e) => setSubject(e.target.value)} />
              <Select value={experience} onChange={(e) => setExperience(e.target.value)}>
                <option value="">Any experience</option>
                <option value="0">Fresher</option>
                <option value="1">1+ years</option>
                <option value="3">3+ years</option>
                <option value="5">5+ years</option>
                <option value="10">10+ years</option>
              </Select>
            </div>
          </div>

          {activeFilters.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-muted">Active filters</span>
              {activeFilters.map((filter) => (
                <button
                  key={filter.key}
                  type="button"
                  onClick={() => clearFilter(filter.key, filter.clear)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-muted transition hover:border-brand-200 hover:text-brand-600"
                >
                  {filter.label} <X className="h-3 w-3" />
                </button>
              ))}
              <button type="button" onClick={clearAll} className="text-xs font-bold text-brand-600 hover:underline">Clear all</button>
            </div>
          )}
        </div>
      </section>

      <section className="section pt-10 sm:pt-12">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 sm:px-6 lg:grid-cols-[260px_1fr] lg:px-8">
          <aside className="hidden lg:block">
            <div className="sticky top-24 rounded-2xl border border-line bg-surface p-5 shadow-soft">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="h-4 w-4 text-brand-600" />
                <h2 className="text-sm font-bold text-body">Refine your search</h2>
              </div>
              <p className="mt-2 text-xs leading-5 text-muted">Filters update the role list without losing your search context.</p>
              <div className="mt-5 space-y-4">
                <div>
                  <p className="mb-1.5 text-xs font-bold text-body">Subject or department</p>
                  <Input placeholder="e.g. Mathematics" value={subject} onChange={(e) => setSubject(e.target.value)} />
                </div>
                <div className="border-t border-line pt-4">
                  <p className="mb-1.5 text-xs font-bold text-body">Experience</p>
                  <Select value={experience} onChange={(e) => setExperience(e.target.value)}>
                    <option value="">Any experience</option>
                    <option value="0">Fresher</option>
                    <option value="1">1+ years</option>
                    <option value="3">3+ years</option>
                    <option value="5">5+ years</option>
                    <option value="10">10+ years</option>
                  </Select>
                </div>
                <Button className="w-full" onClick={() => pushFilters()}>Apply filters</Button>
              </div>
            </div>
          </aside>

          <div>
            <div className="mb-4 flex items-center justify-between gap-3">
              <p className="text-sm text-muted"><span className="font-bold text-body">{meta.total}</span> role{meta.total === 1 ? '' : 's'} found</p>
              <Link to="/application-status" className="text-xs font-bold text-brand-600 hover:underline">Already applied? Track status</Link>
            </div>

            <DataState loading={isLoading} error={error} isEmpty={!isLoading && rows.length === 0} emptyText="No vacancies match your search" onRetry={() => refetch()}>
              <div className="space-y-3">
                {rows.map((vacancy) => {
                  const isSaved = saved.includes(vacancy.slug);
                  return (
                    <div key={vacancy.slug} className="group relative rounded-2xl border border-line bg-surface transition duration-200 hover:border-brand-200 hover:shadow-lift">
                      <Link to={`/jobs/${vacancy.slug}`} className="block p-5 sm:p-6">
                        <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
                          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-brand-600 text-sm font-bold text-white">
                            {(vacancy.school?.name ?? 'School').slice(0, 2).toUpperCase()}
                          </span>
                          <div className="min-w-0 flex-1 pr-10">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="inline-flex rounded-full bg-marigold-50 px-2.5 py-1 text-[11px] font-bold text-marigold-700">{humanize(vacancy.jobType)}</span>
                              {vacancy.department && <Badge className="bg-ink-100 text-ink-600">{vacancy.department}</Badge>}
                            </div>
                            <h2 className="mt-2 text-lg font-bold text-body transition group-hover:text-brand-600">{vacancy.title}</h2>
                            <p className="mt-1 text-sm text-muted">{vacancy.school?.name ?? 'Verified school'}</p>

                            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted">
                              <span className="inline-flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5" /> {vacancy.city ?? 'India'}</span>
                              <span className="inline-flex items-center gap-1.5"><Briefcase className="h-3.5 w-3.5" /> {vacancy.openings} opening{vacancy.openings === 1 ? '' : 's'}</span>
                              <span className="inline-flex items-center gap-1.5"><Users className="h-3.5 w-3.5" /> {vacancy.applicationsCount} applicant{vacancy.applicationsCount === 1 ? '' : 's'}</span>
                              <span className={`inline-flex items-center gap-1.5 ${relativeDays(vacancy.lastDate) === 'Closed' ? 'text-clay-600' : 'text-marigold-700'}`}><Clock className="h-3.5 w-3.5" /> {relativeDays(vacancy.lastDate)}</span>
                            </div>

                            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
                              <span className="text-xs text-muted">Apply by {fmtDate(vacancy.lastDate)}</span>
                              {vacancy.showSalary && (vacancy.salaryMin || vacancy.salaryMax) ? (
                                <span className="text-sm font-bold text-body">₹{vacancy.salaryMin?.toLocaleString('en-IN') ?? '—'} – ₹{vacancy.salaryMax?.toLocaleString('en-IN') ?? '—'} / month</span>
                              ) : (
                                <span className="text-xs text-muted">Salary shared during process</span>
                              )}
                            </div>
                          </div>
                        </div>
                      </Link>
                      <button
                        onClick={() => toggleSaved(vacancy.slug)}
                        className={`absolute right-4 top-4 grid h-10 w-10 place-items-center rounded-xl border transition ${isSaved ? 'border-brand-200 bg-brand-50 text-brand-700' : 'border-line text-muted hover:border-ink-300 hover:text-body'}`}
                        aria-label={isSaved ? 'Remove saved job' : 'Save job'}
                      >
                        <Bookmark className={`h-4 w-4 ${isSaved ? 'fill-current' : ''}`} />
                      </button>
                    </div>
                  );
                })}
              </div>
              <Pagination
                page={page}
                total={meta.total}
                limit={meta.limit}
                onChange={(next) => {
                  const nextParams = new URLSearchParams(params);
                  if (next > 1) nextParams.set('page', String(next));
                  else nextParams.delete('page');
                  setParams(nextParams);
                }}
              />
            </DataState>
          </div>
        </div>
      </section>
    </div>
  );
}

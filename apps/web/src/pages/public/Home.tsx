import { FormEvent, useMemo, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  BadgeCheck,
  BookOpen,
  Briefcase,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  FileText,
  GraduationCap,
  MapPin,
  Package,
  ScanEye,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Store,
  Users,
} from 'lucide-react';
import { api, buildQuery, type PublicVacancy } from '../../lib/api';
import { fmtDate, humanize, relativeDays } from '../../lib/format';
import { SectionHeading, cn } from '../../components/ui';
import { useI18n } from '../../lib/i18n';

const categories = [
  {
    name: 'Uniforms',
    desc: 'Class-wise size breakups, approved fabrics, and dependable delivery windows.',
    icon: ShoppingBag,
    accent: 'bg-brand-50 text-brand-600',
    span: 'lg:col-span-2 lg:row-span-2',
    featured: true,
    meta: 'Most ordered',
  },
  {
    name: 'ID cards & printing',
    desc: 'Student and staff cards, diaries, certificates, and annual reports.',
    icon: Sparkles,
    accent: 'bg-marigold-50 text-marigold-700',
    span: '',
  },
  {
    name: 'Books & stationery',
    desc: 'Textbooks, notebooks, and class-ready kits from verified sellers.',
    icon: BookOpen,
    accent: 'bg-success-50 text-success-700',
    span: '',
  },
  {
    name: 'Courses & training',
    desc: 'Teacher development, student programmes, and campus workshops.',
    icon: GraduationCap,
    accent: 'bg-brand-50 text-brand-700',
    span: '',
  },
  {
    name: 'Equipment & furniture',
    desc: 'Lab, sports, smart-class, and campus furniture requirements.',
    icon: Package,
    accent: 'bg-marigold-50 text-marigold-800',
    span: '',
  },
  {
    name: 'Facilities & services',
    desc: 'Transport, security, canteen, cleaning, and campus services.',
    icon: Building2,
    accent: 'bg-ink-100 text-ink-700',
    span: '',
  },
];

const schoolMarks = [
  'Sunrise Public School',
  'Greenwood International',
  'Crescent Academy',
  'Nova Public School',
  'Riverdale School',
  'Maple Grove',
  'Orchid Learning',
  'Mount Vista',
];

const principles = [
  { title: 'Verified participants', desc: 'Schools and vendors are reviewed before they transact.', icon: BadgeCheck },
  { title: 'Transparent quotations', desc: 'Line-item comparisons make every rupee accountable.', icon: FileText },
  { title: 'Protected payments', desc: 'Order milestones and settlement records stay visible.', icon: ShieldCheck },
  { title: 'Accountable hiring', desc: 'Offers, placement fees, and candidate confirmation are recorded.', icon: Users },
];

const quoteVendors = [
  { name: 'Shree Uniforms', initials: 'SU', base: 618, days: 12, bulkAt: 1200, bulkOff: 30, audits: 3, replacementDays: 7 },
  { name: 'Campus Threads', initials: 'CT', base: 626, days: 18, bulkAt: 1600, bulkOff: 55, audits: 5, replacementDays: 10 },
  { name: 'Nova Apparel Co.', initials: 'NA', base: 604, days: 14, bulkAt: 1000, bulkOff: 15, audits: 4, replacementDays: 7 },
];

const money = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

function quoteTotal(base: number, quantity: number, bulkAt: number, bulkOff: number, days: number, needIn: number) {
  const unit = base - (quantity >= bulkAt ? bulkOff : 0);
  const urgency = days > needIn ? 1.035 : 1;
  return Math.round((unit * quantity * urgency) / 100) * 100;
}

function clampPercent(value: number) {
  return Math.min(88, Math.max(12, value));
}

const teacherCandidates = [
  { name: 'Ananya Rao', initials: 'AR', subject: 'Senior Maths · 8 yrs', location: 'Jaipur', match: 96, checks: 3, demo: 94 },
  { name: 'Vikram Shah', initials: 'VS', subject: 'Maths + Physics · 6 yrs', location: 'Jaipur', match: 91, checks: 3, demo: 89 },
  { name: 'Meera Nair', initials: 'MN', subject: 'Middle school Maths · 5 yrs', location: 'Remote', match: 87, checks: 2, demo: 86 },
];

function HiringPreview({ candidateIndex, onSelect }: { candidateIndex: number; onSelect: (index: number) => void }) {
  const candidate = teacherCandidates[candidateIndex];
  return (
    <div className="animate-fade-up">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-muted sm:text-[10px] sm:tracking-[0.18em]">
            <span className="hidden sm:inline">Hiring · </span>VAC-2026-018
          </p>
          <h3 className="mt-1 font-display text-lg font-bold text-body">Senior Maths teacher</h3>
        </div>
        <span className="shrink-0 rounded-full bg-marigold-50 px-2.5 py-1 text-[10px] font-bold text-marigold-700">3 candidates</span>
      </div>

      <div className="mt-2 flex flex-wrap gap-1.5 text-[9px] font-semibold text-muted">
        {['CBSE', 'Grades 9–12', 'Jaipur'].map((tag) => (
          <span key={tag} className="rounded-full bg-canvas px-2 py-1">{tag}</span>
        ))}
      </div>

      <div className="mt-2.5 space-y-1.5">
        {teacherCandidates.map((item, index) => {
          const active = index === candidateIndex;
          return (
            <button
              key={item.name}
              type="button"
              onClick={() => onSelect(index)}
              aria-pressed={active}
              className={cn(
                'relative flex w-full items-center gap-2.5 rounded-xl border p-2.5 text-left transition-all duration-300',
                active
                  ? 'border-brand-200 bg-brand-50/50 ring-1 ring-brand-100'
                  : 'border-line bg-surface hover:border-brand-200 hover:bg-brand-50/30',
              )}
            >
              {index === 0 && (
                <span className="absolute -top-2 right-3 rounded-full bg-brand-600 px-2 py-0.5 text-[8px] font-bold uppercase tracking-wide text-white">
                  Best match
                </span>
              )}
              <span
                className={cn(
                  'grid h-8 w-8 shrink-0 place-items-center rounded-lg text-[10px] font-bold',
                  active ? 'bg-brand-600 text-white' : 'bg-canvas text-muted',
                )}
              >
                {item.initials}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-bold text-body">{item.name}</p>
                <p className="truncate text-[10px] text-muted">{item.subject} · {item.location}</p>
              </div>
              <div className="shrink-0 text-right">
                <p className="text-[13px] font-bold text-body">{item.match}% match</p>
                <p className="text-[9px] font-bold text-success-600">{item.checks} checks cleared</p>
              </div>
            </button>
          );
        })}
      </div>

      <div className="mt-2.5 flex items-center justify-between gap-3 rounded-xl bg-ink-900 p-2.5 text-white">
        <div className="min-w-0">
          <p className="text-[8px] uppercase tracking-[0.14em] text-white/45">Demo class {candidate.demo}% · {candidate.checks} checks cleared</p>
          <p className="truncate text-[13px] font-bold">{candidate.name} · {candidate.subject}</p>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-marigold-400 px-3 py-2 text-[11px] font-bold text-ink-900">
          Shortlist <ArrowRight className="h-3.5 w-3.5" />
        </span>
      </div>
    </div>
  );
}

function QuoteMockup() {
  const [view, setView] = useState<'sourcing' | 'hiring'>('sourcing');
  const [quantity, setQuantity] = useState(800);
  const [needIn, setNeedIn] = useState(15);
  const [verifying, setVerifying] = useState(false);
  const [comparing, setComparing] = useState(false);
  const [candidateIndex, setCandidateIndex] = useState(0);
  const [lens, setLens] = useState({ x: 62, y: 50 });
  const candidate = teacherCandidates[candidateIndex];

  const quotes = useMemo(
    () =>
      quoteVendors
        .map((vendor) => ({
          ...vendor,
          total: quoteTotal(vendor.base, quantity, vendor.bulkAt, vendor.bulkOff, vendor.days, needIn),
        }))
        .sort((a, b) => a.total - b.total),
    [quantity, needIn],
  );

  const best = quotes[0];
  const runnerUp = quotes[1];
  const fastest = [...quotes].sort((a, b) => a.days - b.days)[0];

  function moveLens(event: ReactPointerEvent<HTMLDivElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    setLens({
      x: clampPercent(((event.clientX - rect.left) / rect.width) * 100),
      y: clampPercent(((event.clientY - rect.top) / rect.height) * 100),
    });
  }

  return (
    <div className="relative mx-auto w-full max-w-[540px] animate-fade-up lg:mx-0">
      <div className="pointer-events-none absolute -inset-8 -z-10 rounded-full bg-marigold-200/30 blur-3xl" />
      <div className="overflow-hidden rounded-3xl border border-line bg-surface shadow-float">
        <div className="flex items-center justify-between gap-2 border-b border-line px-3 py-2.5 sm:px-5">
          <div className="hidden items-center gap-1.5 sm:flex" aria-hidden="true">
            <span className="h-2.5 w-2.5 rounded-full bg-clay-300" />
            <span className="h-2.5 w-2.5 rounded-full bg-marigold-300" />
            <span className="h-2.5 w-2.5 rounded-full bg-success-300" />
          </div>
          <div className="inline-flex rounded-full border border-line bg-canvas p-0.5" role="tablist" aria-label="Hero preview mode">
            {(['sourcing', 'hiring'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                role="tab"
                aria-selected={view === mode}
                onClick={() => setView(mode)}
                className={cn(
                  'rounded-full px-2.5 py-1 text-[9px] font-bold capitalize transition',
                  view === mode ? 'bg-ink-900 text-white' : 'text-muted hover:text-body',
                )}
              >
                {mode}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <div
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-[9px] font-bold sm:px-2.5 sm:text-[10px]',
                view === 'sourcing' ? 'bg-success-50 text-success-700' : 'bg-marigold-50 text-marigold-700',
              )}
            >
              <span className={cn('h-1.5 w-1.5 animate-pulse-soft rounded-full', view === 'sourcing' ? 'bg-success-500' : 'bg-marigold-500')} />
              <span className="hidden sm:inline">{view === 'sourcing' ? 'Quotations open' : 'Shortlist open'}</span>
            </div>
            <button
              type="button"
              onClick={() => setVerifying((value) => !value)}
              aria-pressed={verifying}
              aria-label={verifying ? 'Stop verification lens' : 'Show verification lens'}
              className={cn(
                'inline-flex items-center gap-1 rounded-full border px-2 py-1 text-[9px] font-bold uppercase tracking-wide transition',
                verifying
                  ? 'border-marigold-300/60 bg-marigold-400/15 text-marigold-600'
                  : 'border-line bg-surface text-muted hover:border-brand-200 hover:text-body',
              )}
            >
              <ScanEye className="h-3 w-3" />
              <span className="hidden sm:inline">{verifying ? 'Scanning' : 'Verify'}</span>
            </button>
          </div>
        </div>

        <div
          className={cn('relative p-4 sm:p-5', verifying && 'cursor-crosshair')}
          onPointerMove={moveLens}
          onPointerDown={moveLens}
        >
          {view === 'sourcing' ? (
            <>
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-muted sm:text-[10px] sm:tracking-[0.18em]">
                <span className="hidden sm:inline">Requirement · </span>RFQ-2026-014
              </p>
              <h3 className="mt-1 font-display text-lg font-bold text-body">Senior school uniforms</h3>
            </div>
            <button
              type="button"
              onClick={() => setComparing((value) => !value)}
              aria-pressed={comparing}
              className={cn(
                'shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold transition',
                comparing
                  ? 'bg-ink-900 text-white hover:bg-ink-800'
                  : 'bg-brand-50 text-brand-700 hover:bg-brand-100',
              )}
            >
              {comparing ? 'Ranked view' : 'Compare 3 quotes'}
            </button>
          </div>

          <div className="mt-3 rounded-xl border border-line bg-canvas px-3 py-2">
            <div className="grid gap-2.5 sm:grid-cols-[1fr_auto] sm:items-end sm:gap-4">
              <label className="block">
                <span className="flex items-center justify-between gap-3 text-[9px] font-bold uppercase tracking-[0.12em] text-muted">
                  <span>Quantity</span>
                  <span className="text-body">{quantity} sets</span>
                </span>
                <input
                  type="range"
                  min={600}
                  max={2000}
                  step={100}
                  value={quantity}
                  onChange={(event) => setQuantity(Number(event.target.value))}
                  aria-label="Uniform quantity"
                  className="mt-1.5 h-1.5 w-full cursor-pointer accent-marigold-500"
                />
              </label>
              <div>
                <p className="text-[9px] font-bold uppercase tracking-[0.12em] text-muted">Needed in</p>
                <div className="mt-1 flex gap-1">
                  {[10, 15, 20].map((days) => (
                    <button
                      key={days}
                      type="button"
                      onClick={() => setNeedIn(days)}
                      aria-pressed={needIn === days}
                      className={cn(
                        'rounded-md px-2 py-1 text-[9px] font-bold transition',
                        needIn === days
                          ? 'bg-ink-900 text-white'
                          : 'border border-line bg-surface text-muted hover:text-body',
                      )}
                    >
                      {days}d
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {comparing ? (
            <div className="mt-2.5 overflow-hidden rounded-xl border border-line">
              <div className="grid grid-cols-[1.25fr_1fr_0.62fr_0.72fr] gap-2 bg-canvas px-2.5 py-1.5 text-[8px] font-bold uppercase tracking-[0.1em] text-muted">
                <span>Vendor</span>
                <span className="text-right">Total</span>
                <span className="text-right">Need</span>
                <span className="text-right">Audit</span>
              </div>
              {quotes.map((quote, index) => {
                const express = quote.days > needIn;
                return (
                  <div
                    key={quote.name}
                    className={cn(
                      'grid grid-cols-[1.25fr_1fr_0.62fr_0.72fr] items-center gap-2 border-t border-line px-2.5 py-2',
                      index === 0 && 'bg-success-50/50',
                    )}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[10px] font-bold text-body">{quote.name}</p>
                      <p className="text-[8px] text-muted">{quote.replacementDays}-day replacement</p>
                    </div>
                    <p className="text-right text-[10px] font-bold text-body">{money.format(quote.total)}</p>
                    <p className={cn('text-right text-[9px] font-bold', express ? 'text-marigold-600' : 'text-success-600')}>
                      {quote.days}d{express ? ' +' : ''}
                    </p>
                    <p className="text-right text-[9px] font-bold text-muted">{quote.audits} audit{quote.audits === 1 ? '' : 's'}</p>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="mt-2.5 space-y-1.5">
              {quotes.map((quote, index) => {
                const isBest = index === 0;
                const express = quote.days > needIn;
                return (
                  <div
                    key={quote.name}
                    className={cn(
                      'relative flex items-center gap-2.5 rounded-xl border p-2.5 transition-all duration-300',
                      isBest
                        ? 'border-success-200 bg-success-50/50 ring-1 ring-success-100'
                        : 'border-line bg-surface',
                    )}
                  >
                    {isBest && (
                      <span className="absolute -top-2 right-3 rounded-full bg-success-600 px-2 py-0.5 text-[8px] font-bold uppercase tracking-wide text-white">
                        Best price
                      </span>
                    )}
                    <span
                      className={cn(
                        'grid h-8 w-8 shrink-0 place-items-center rounded-lg text-[10px] font-bold',
                        isBest ? 'bg-success-600 text-white' : 'bg-canvas text-muted',
                      )}
                    >
                      {quote.initials}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-bold text-body">{quote.name}</p>
                      <p className="truncate text-[10px] text-muted">
                        {quote.days} day delivery{express ? ' · express fee' : ''} · {money.format(Math.round(quote.total / quantity))}/unit
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-[13px] font-bold text-body">{money.format(quote.total)}</p>
                      <p className={cn('text-[9px] font-bold', isBest ? 'text-success-600' : 'text-muted')}>
                        {isBest ? `Save ${money.format(runnerUp.total - best.total)}` : quote.days === fastest.days ? 'Fastest' : `${quote.audits} audits`}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="mt-2.5 flex items-center justify-between gap-3 rounded-xl bg-ink-900 p-2.5 text-white">
            <div className="min-w-0">
              <p className="text-[8px] uppercase tracking-[0.14em] text-white/45">Lowest total · {best.days}d delivery · {best.audits} audits</p>
              <p className="truncate text-[13px] font-bold">{best.name} · {money.format(best.total)}</p>
            </div>
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-marigold-400 px-3 py-2 text-[11px] font-bold text-ink-900">
              Accept <ArrowRight className="h-3.5 w-3.5" />
            </span>
          </div>
            </>
          ) : (
            <HiringPreview candidateIndex={candidateIndex} onSelect={setCandidateIndex} />
          )}

          {verifying && (
            <div
              className="pointer-events-none absolute z-30 -translate-x-1/2 -translate-y-1/2 transition-[left,top] duration-75"
              style={{ left: `${lens.x}%`, top: `${lens.y}%` }}
            >
              <div className="relative grid h-32 w-32 place-items-center rounded-full border border-marigold-300/80 bg-ink-950/95 shadow-[0_18px_50px_rgba(2,6,23,0.35)] backdrop-blur sm:h-36 sm:w-36">
                <div className="absolute inset-1.5 rounded-full border border-white/10" />
                <div className="relative px-3 text-[8px] text-white/70 sm:px-4 sm:text-[9px]">
                  <p className="text-[7px] font-bold uppercase tracking-[0.18em] text-marigold-300 sm:text-[8px]">
                    {view === 'sourcing' ? 'Verified record' : 'Candidate checks'}
                  </p>
                  {view === 'sourcing' ? (
                    <>
                      <p className="mt-2 flex items-center gap-1.5"><BadgeCheck className="h-3 w-3 text-success-400" /> Vendor KYC</p>
                      <p className="mt-1 flex items-center gap-1.5"><ShieldCheck className="h-3 w-3 text-success-400" /> GST + bank match</p>
                      <p className="mt-1 flex items-center gap-1.5"><CheckCircle2 className="h-3 w-3 text-success-400" /> 3 audit events</p>
                      <p className="mt-2 border-t border-white/10 pt-1.5 text-[7px] text-white/35 sm:text-[8px]">Payment protection active</p>
                    </>
                  ) : (
                    <>
                      <p className="mt-2 flex items-center gap-1.5"><BadgeCheck className="h-3 w-3 text-success-400" /> Identity verified</p>
                      <p className="mt-1 flex items-center gap-1.5"><ShieldCheck className="h-3 w-3 text-success-400" /> Qualification check</p>
                      <p className="mt-1 flex items-center gap-1.5"><CheckCircle2 className="h-3 w-3 text-success-400" /> 2 reference calls</p>
                      <p className="mt-2 border-t border-white/10 pt-1.5 text-[7px] text-white/35 sm:text-[8px]">Demo class {candidate.demo}%</p>
                    </>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

    </div>
  );
}

function JobPreview({ job }: { job: PublicVacancy }) {
  return (
    <Link
      to={`/jobs/${job.slug}`}
      className="group flex h-full flex-col rounded-2xl border border-line bg-surface p-5 transition duration-200 hover:border-brand-200 hover:shadow-lift"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand-600 text-sm font-bold text-white">
            {(job.school?.name ?? 'School').slice(0, 2).toUpperCase()}
          </span>
          <div className="min-w-0">
            <p className="truncate text-xs text-muted">{job.school?.name ?? 'School'}</p>
            <h3 className="mt-0.5 line-clamp-2 font-bold leading-snug text-body group-hover:text-brand-600">{job.title}</h3>
          </div>
        </div>
        <span className="shrink-0 rounded-full bg-marigold-50 px-2.5 py-1 text-[10px] font-bold text-marigold-700">{humanize(job.jobType)}</span>
      </div>
      <div className="mt-4 flex flex-wrap gap-3 text-xs text-muted">
        <span className="inline-flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5" /> {job.city ?? 'India'}</span>
        <span className="inline-flex items-center gap-1.5"><Briefcase className="h-3.5 w-3.5" /> {job.openings} opening{job.openings === 1 ? '' : 's'}</span>
        <span className="inline-flex items-center gap-1.5"><Clock className="h-3.5 w-3.5" /> {relativeDays(job.lastDate)}</span>
      </div>
      <div className="mt-auto flex items-center justify-between border-t border-line pt-3 text-xs">
        <span className="text-muted">Apply by {fmtDate(job.lastDate)}</span>
        <span className="inline-flex items-center gap-1 font-bold text-brand-600">
          View role <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
        </span>
      </div>
    </Link>
  );
}

export default function Home() {
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [city, setCity] = useState('');
  const { t } = useI18n();

  const { data: statsData } = useQuery({
    queryKey: ['public-stats'],
    queryFn: () => api.get<{ schools: number; vendors: number; vacancies: number; applications: number }>('/public/stats'),
  });
  const { data: jobsData } = useQuery({
    queryKey: ['home-jobs'],
    queryFn: () => api.get<PublicVacancy[]>('/public/vacancies?limit=3'),
  });
  const stats = statsData?.data;
  const jobs = jobsData?.data ?? [];

  const heroStats =
    stats && stats.schools >= 12 && stats.vendors >= 12
      ? [
          { label: 'Verified schools', value: stats.schools.toLocaleString('en-IN'), note: 'Buying on the platform', icon: Building2 },
          { label: 'Reviewed vendors', value: stats.vendors.toLocaleString('en-IN'), note: 'Across six categories', icon: Store },
          { label: 'Open roles', value: stats.vacancies.toLocaleString('en-IN'), note: 'Teaching and leadership', icon: GraduationCap },
        ]
      : [
          { label: 'Categories', value: '6', note: 'Uniforms to furniture', icon: ShoppingBag },
          { label: 'Quotes / RFQ', value: '3+', note: 'Compared side by side', icon: FileText },
          { label: 'Support response', value: '1 day', note: 'On business days', icon: Clock },
        ];

  function searchJobs(e: FormEvent) {
    e.preventDefault();
    navigate(`/jobs${buildQuery({ q, city })}`);
  }

  return (
    <div>
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0 bg-grid opacity-40 [mask-image:linear-gradient(to_bottom,black,transparent_85%)]" />
        <div className="pointer-events-none absolute -right-52 top-0 h-[40rem] w-[40rem] rounded-full bg-brand-200/30 blur-[120px]" />
        <div className="pointer-events-none absolute -left-40 top-40 h-[30rem] w-[30rem] rounded-full bg-marigold-200/30 blur-[110px]" />

        <div className="relative mx-auto w-full max-w-7xl px-4 pb-8 pt-6 sm:px-6 sm:pt-12 lg:px-8 lg:pb-8 lg:pt-5">
          <div className="grid items-center gap-4 lg:grid-cols-[1.05fr_0.95fr] lg:gap-x-8 lg:gap-y-2">
            <div className="animate-fade-up">
              <div className="inline-flex items-center gap-2.5 rounded-full border border-line bg-surface px-3 py-1.5 text-[11px] font-bold text-muted shadow-soft">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-marigold-400 opacity-70" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-marigold-400" />
                </span>
                {t('hero.eyebrow')}
                <span className="text-ink-300">·</span>
                <span className="text-brand-600">
                  {stats && stats.vacancies > 0
                    ? `${stats.vacancies} ${stats.vacancies === 1 ? t('hero.openRole') : t('hero.openRoles')}`
                    : t('hero.live')}
                </span>
              </div>

              <h1 className="display-xl mt-4 max-w-[14ch] text-[2.5rem] text-body sm:text-[3.75rem] lg:text-[clamp(3rem,6vh,4rem)] lg:leading-[0.96]">
                {t('hero.titleA')}{' '}
                <span className="text-brand-600">{t('hero.titleB1')}{' '}
                  <span className="relative inline-block">
                    {t('hero.titleB2')}
                    <svg className="absolute -bottom-1 left-0 h-2.5 w-full text-marigold-400 sm:-bottom-2" viewBox="0 0 300 12" preserveAspectRatio="none" aria-hidden="true">
                      <path d="M2 8C70 2 205 1 298 7" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
                    </svg>
                  </span>
                </span>
              </h1>

              <p className="mt-4 max-w-xl text-base leading-7 text-muted sm:text-lg">{t('hero.sub')}</p>

              <div className="mt-5 flex flex-wrap items-center gap-3">
                <Link to="/contact" className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-brand-700">
                  {t('hero.ctaPrimary')} <ArrowRight className="h-4 w-4" />
                </Link>
                <Link to="/contact" className="inline-flex items-center gap-2 rounded-xl border border-line bg-surface px-5 py-3 text-sm font-bold text-body transition hover:border-brand-200 hover:text-brand-600">
                  {t('hero.ctaSecondary')}
                </Link>
                <Link to="/jobs" className="inline-flex items-center gap-1.5 px-1 py-3 text-sm font-bold text-brand-600 transition hover:gap-2.5">
                  <Briefcase className="h-4 w-4" /> {t('hero.jobsCta')}
                </Link>
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted">
                {[t('hero.note1'), t('hero.note2'), t('hero.note3')].map((note) => (
                  <span key={note} className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="h-4 w-4 text-success-600" /> {note}
                  </span>
                ))}
              </div>
            </div>

            <div className="order-4 lg:order-2">
              <QuoteMockup />
            </div>

            <div className="order-2 space-y-2 lg:order-3 lg:col-span-2">
              <form
                onSubmit={searchJobs}
                className="grid gap-2 rounded-2xl border border-line bg-surface p-1.5 shadow-lift transition focus-within:border-brand-300 focus-within:ring-4 focus-within:ring-brand-100/60 sm:grid-cols-[minmax(0,1fr)_12rem_auto] sm:p-2"
              >
                <div className="relative">
                  <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                  <input
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                    placeholder={t('hero.searchRole')}
                    aria-label={t('hero.searchRole')}
                    className="w-full rounded-xl bg-transparent py-3 pl-11 pr-3 text-sm text-body outline-none placeholder:text-muted/70 sm:py-4"
                  />
                </div>
                <div className="relative border-t border-line sm:border-l sm:border-t-0">
                  <MapPin className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                  <input
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder={t('hero.searchCity')}
                    aria-label={t('hero.searchCity')}
                    className="w-full rounded-xl bg-transparent py-3 pl-11 pr-3 text-sm text-body outline-none placeholder:text-muted/70 sm:py-4"
                  />
                </div>
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-ink-900 px-6 py-3 text-sm font-bold text-white transition hover:bg-ink-800 sm:py-4"
                >
                  <Search className="h-4 w-4" /> {t('hero.search')}
                </button>
              </form>

              <div className="flex flex-nowrap items-center gap-1.5 overflow-x-auto pb-1 text-[11px] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                <span className="mr-1 hidden shrink-0 font-semibold text-muted sm:inline">{t('hero.popular')}:</span>
                {['Mathematics', 'Science', 'Primary teacher', 'Leadership'].map((role) => (
                  <button
                    key={role}
                    type="button"
                    onClick={() => navigate(`/jobs${buildQuery({ q: role, city })}`)}
                    className="shrink-0 rounded-full border border-line bg-surface px-2.5 py-1 font-semibold text-muted transition hover:border-brand-200 hover:text-brand-600"
                  >
                    {role}
                  </button>
                ))}
              </div>
            </div>

            <div className="order-3 grid grid-cols-3 divide-x divide-line overflow-hidden rounded-2xl border border-line bg-surface/70 lg:order-4 lg:col-span-2">
              {heroStats.map((stat) => (
                <div key={stat.label} className="flex flex-col items-start gap-1.5 px-3 py-3 sm:flex-row sm:items-center sm:gap-3 sm:px-6">
                  <span className="hidden h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600 sm:grid">
                    <stat.icon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="font-display text-lg font-bold leading-none text-body sm:text-xl">{stat.value}</p>
                    <p className="mt-1 text-[10px] font-bold leading-tight text-body sm:text-[11px]">{stat.label}</p>
                    <p className="mt-0.5 hidden text-[11px] text-muted sm:block">{stat.note}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="border-y border-line bg-surface">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <p className="text-center text-[11px] font-bold uppercase tracking-[0.2em] text-muted">{t('trust.title')}</p>
          <div className="mask-fade-x relative mt-5 overflow-hidden">
            <div className="flex w-max animate-marquee items-center gap-12 hover:[animation-play-state:paused]">
              {[...schoolMarks, ...schoolMarks].map((name, index) => (
                <span key={`${name}-${index}`} className="inline-flex shrink-0 items-center gap-2 text-sm font-bold text-ink-400">
                  <span className="grid h-6 w-6 place-items-center rounded-md bg-ink-100 text-[10px] font-extrabold text-ink-500">
                    {name.slice(0, 1)}
                  </span>
                  {name}
                </span>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-2xl">
              <p className="eyebrow">{t('categories.eyebrow')}</p>
              <h2 className="mt-3 display-lg text-body">{t('categories.title')}</h2>
              <p className="mt-4 text-sm leading-7 text-muted sm:text-base">{t('categories.sub')}</p>
            </div>
            <Link to="/services" className="inline-flex shrink-0 items-center gap-1.5 text-sm font-bold text-brand-600 transition hover:gap-2.5">
              Explore all categories <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-10 grid auto-rows-[minmax(190px,auto)] gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {categories.map((category) => (
              <Link
                key={category.name}
                to="/services"
                className={cn(
                  'group relative flex flex-col overflow-hidden rounded-2xl border border-line bg-surface p-6 transition duration-200 hover:border-brand-200 hover:shadow-lift',
                  category.span,
                  category.featured ? 'justify-between sm:col-span-2 lg:col-span-2 lg:row-span-2' : '',
                )}
              >
                {category.featured && (
                  <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-brand-100/60 blur-3xl" />
                )}
                <div className="relative">
                  <div className="flex items-center justify-between gap-3">
                    <span className={cn('grid h-12 w-12 place-items-center rounded-2xl', category.accent)}>
                      <category.icon className="h-5 w-5" />
                    </span>
                    {category.meta && (
                      <span className="rounded-full bg-marigold-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-marigold-700">
                        {category.meta}
                      </span>
                    )}
                  </div>
                  <h3 className="mt-5 text-lg font-bold text-body group-hover:text-brand-600">{category.name}</h3>
                  <p className="mt-2 max-w-md text-sm leading-6 text-muted">{category.desc}</p>
                </div>

                {category.featured && (
                  <div className="relative mt-6 rounded-xl border border-line bg-canvas p-4">
                    <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-[0.16em] text-muted">
                      <span>Size-wise demand</span>
                      <span className="text-success-600">Live</span>
                    </div>
                    <div className="mt-3 grid grid-cols-3 gap-2">
                      {[
                        ['S', '420'],
                        ['M', '680'],
                        ['L', '510'],
                      ].map(([size, count]) => (
                        <div key={size} className="rounded-lg border border-line bg-surface px-3 py-2.5">
                          <p className="text-[10px] font-semibold text-muted">Size {size}</p>
                          <p className="mt-0.5 text-sm font-bold text-body">{count} units</p>
                        </div>
                      ))}
                    </div>
                    <div className="mt-3 flex items-center justify-between rounded-lg bg-ink-900 px-3 py-2.5 text-white">
                      <span className="text-[11px] text-white/55">Best verified quote</span>
                      <span className="text-xs font-bold">?4,82,000</span>
                    </div>
                  </div>
                )}

                <span className="mt-5 inline-flex items-center gap-1.5 text-xs font-bold text-brand-600 opacity-0 transition group-hover:opacity-100">
                  Explore category <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="border-y border-line bg-surface">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <div className="max-w-2xl">
            <p className="eyebrow">{t('roles.eyebrow')}</p>
            <h2 className="mt-3 display-lg text-body">{t('roles.title')}</h2>
          </div>

          <div className="mt-10 grid gap-4 lg:grid-cols-3">
            <div className="flex flex-col rounded-2xl border border-line bg-canvas p-6 lg:col-span-1">
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-brand-600 text-white"><Building2 className="h-5 w-5" /></span>
              <p className="mt-5 text-[11px] font-bold uppercase tracking-[0.16em] text-muted">{t('roles.school')}</p>
              <h3 className="mt-1 text-xl font-bold text-body">{t('roles.schoolTitle')}</h3>
              <ul className="mt-4 space-y-2.5 text-sm text-muted">
                {['One requirement, many verified quotes', 'Protected payments and order tracking', 'Hiring records and placement confirmations'].map((item) => (
                  <li key={item} className="flex items-start gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-success-600" /> {item}</li>
                ))}
              </ul>
              <Link to="/services" className="mt-auto inline-flex items-center gap-1.5 pt-6 text-sm font-bold text-brand-600">
                Explore school solutions <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="flex flex-col rounded-2xl border border-line bg-canvas p-6">
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-marigold-400 text-ink-900"><Store className="h-5 w-5" /></span>
              <p className="mt-5 text-[11px] font-bold uppercase tracking-[0.16em] text-muted">{t('roles.vendor')}</p>
              <h3 className="mt-1 text-xl font-bold text-body">{t('roles.vendorTitle')}</h3>
              <ul className="mt-4 space-y-2.5 text-sm text-muted">
                {['Qualified demand from real schools', 'Clear commission and settlement terms', 'A professional catalogue and storefront'].map((item) => (
                  <li key={item} className="flex items-start gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-success-600" /> {item}</li>
                ))}
              </ul>
              <Link to="/contact" className="mt-auto inline-flex items-center gap-1.5 pt-6 text-sm font-bold text-brand-600">
                Become a vendor <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="relative flex flex-col overflow-hidden rounded-2xl bg-ink-900 p-6 text-white">
              <div className="pointer-events-none absolute -right-14 -top-14 h-44 w-44 rounded-full bg-brand-600/30 blur-3xl" />
              <span className="relative grid h-11 w-11 place-items-center rounded-xl bg-white/10 text-marigold-300"><GraduationCap className="h-5 w-5" /></span>
              <p className="relative mt-5 text-[11px] font-bold uppercase tracking-[0.16em] text-white/40">{t('roles.candidate')}</p>
              <h3 className="relative mt-1 text-xl font-bold">{t('roles.candidateTitle')}</h3>
              <ul className="relative mt-4 space-y-2.5 text-sm text-white/65">
                {['Apply in under a minute, no account', 'Contact details stay private', 'Track every application status'].map((item) => (
                  <li key={item} className="flex items-start gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-marigold-300" /> {item}</li>
                ))}
              </ul>
              <Link to="/jobs" className="relative mt-auto inline-flex items-center gap-1.5 pt-6 text-sm font-bold text-marigold-300">
                Browse open jobs <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow={t('jobs.eyebrow')}
            title={t('jobs.title')}
            description={t('jobs.sub')}
            action={<Link to="/jobs" className="link-arrow">{t('jobs.all')} <ArrowRight className="h-4 w-4" /></Link>}
          />
          <div className="mt-9 grid gap-4 md:grid-cols-3">
            {jobs.length > 0
              ? jobs.map((job) => <JobPreview key={job.slug} job={job} />)
              : [0, 1, 2].map((index) => (
                  <div key={index} className="rounded-2xl border border-line bg-surface p-5">
                    <div className="skeleton h-11 w-11 rounded-xl" />
                    <div className="skeleton mt-4 h-4 w-3/4" />
                    <div className="skeleton mt-2 h-3 w-1/2" />
                    <div className="skeleton mt-6 h-3 w-full" />
                  </div>
                ))}
          </div>
        </div>
      </section>

      <section className="border-y border-line bg-canvas">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-center lg:gap-16">
            <div>
              <p className="eyebrow">Trust architecture</p>
              <h2 className="mt-3 display-lg text-body">Built to make the right thing easier.</h2>
              <p className="mt-4 max-w-md text-sm leading-7 text-muted">
                School budgets and people's careers deserve more than scattered messages and spreadsheets. Every decision leaves a clear trail.
              </p>
              <div className="mt-8 grid gap-3 sm:grid-cols-2">
                {principles.map((principle) => (
                  <div key={principle.title} className="rounded-xl border border-line bg-surface p-4">
                    <span className="grid h-9 w-9 place-items-center rounded-lg bg-brand-50 text-brand-600"><principle.icon className="h-4 w-4" /></span>
                    <h3 className="mt-3 text-sm font-bold text-body">{principle.title}</h3>
                    <p className="mt-1 text-xs leading-5 text-muted">{principle.desc}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="relative overflow-hidden rounded-3xl bg-ink-900 p-8 text-white sm:p-10">
              <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-brand-600/25 blur-3xl" />
              <div className="relative">
                <div className="flex items-center gap-1 text-marigold-300">
                  {[0, 1, 2, 3, 4].map((star) => (
                    <Sparkles key={star} className="h-3.5 w-3.5" />
                  ))}
                  <span className="ml-2 text-[11px] font-bold uppercase tracking-[0.16em] text-white/45">School leader feedback</span>
                </div>
                <blockquote className="mt-6 font-display text-2xl font-bold leading-snug sm:text-3xl">
                  "We used to chase quotes across WhatsApp. Now every comparison, approval, and delivery update lives in one place."
                </blockquote>
                <div className="mt-6 flex items-center gap-3">
                  <span className="grid h-10 w-10 place-items-center rounded-full bg-marigold-400 text-sm font-bold text-ink-900">RM</span>
                  <div>
                    <p className="text-sm font-bold">Ritu Mehta</p>
                    <p className="text-xs text-white/50">Administrator · Sunrise Public School</p>
                  </div>
                </div>
                <div className="mt-8 grid grid-cols-3 gap-4 border-t border-white/10 pt-6">
                  {[
                    ['18%', 'average quote savings'],
                    ['3x', 'faster approvals'],
                    ['100%', 'on-record decisions'],
                  ].map(([value, label]) => (
                    <div key={label}>
                      <p className="font-display text-2xl font-bold text-marigold-300">{value}</p>
                      <p className="mt-1 text-[11px] leading-4 text-white/45">{label}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="relative overflow-hidden bg-brand-600">
        <div className="pointer-events-none absolute inset-0 bg-bridge-grid opacity-30" />
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-marigold-300/30 blur-3xl" />
        <div className="relative mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-4 py-14 sm:px-6 md:flex-row md:items-center lg:px-8">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-white/55">Start with clarity</p>
            <h2 className="mt-2 max-w-2xl font-display text-3xl font-bold leading-tight text-white sm:text-4xl">{t('cta.title')}</h2>
            <p className="mt-3 text-sm text-white/65">{t('cta.sub')}</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link to="/contact" className="inline-flex items-center gap-2 rounded-xl bg-marigold-400 px-5 py-3 text-sm font-bold text-ink-900 transition hover:bg-marigold-300">
              {t('hero.ctaPrimary')} <ArrowRight className="h-4 w-4" />
            </Link>
            <Link to="/jobs" className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-5 py-3 text-sm font-bold text-white transition hover:bg-white/15">
              {t('nav.findJobs')}
            </Link>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <SectionHeading eyebrow="Questions" title="What school leaders ask us." align="center" />
          <div className="mt-8 divide-y divide-line rounded-2xl border border-line bg-surface px-6 shadow-soft">
            {[
              ['Is SchoolBridge only for private schools?', 'No. The platform is built for CBSE, ICSE, state board, international, and pre-schools, as well as school groups.'],
              ['How are vendors verified?', 'Vendors go through onboarding and can be blocked or reviewed if risk signals appear. Schools only see vendors linked to their procurement activity.'],
              ['Does applying for a job cost anything?', 'No. Candidates can browse and apply for free. Contact details are protected until a school unlocks them through the hiring process.'],
              ['How are placement fees handled?', 'Placement fees are calculated from the offer details recorded by the school and are shown before confirmation. Candidate confirmation adds another layer of accountability.'],
            ].map(([question, answer]) => (
              <details key={question} className="group py-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-bold text-body">
                  {question}
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-line text-muted transition group-open:rotate-45">+</span>
                </summary>
                <p className="mt-3 max-w-2xl text-sm leading-6 text-muted">{answer}</p>
              </details>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}


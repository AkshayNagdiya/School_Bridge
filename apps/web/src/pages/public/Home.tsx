import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, BookOpen, Briefcase, Building2, GraduationCap, Package, ShieldCheck, ShoppingBag, Sparkles } from 'lucide-react';
import { api } from '../../lib/api';

const categories = [
  { name: 'Uniforms', desc: 'Size-wise quantity breakup for every class.', icon: ShoppingBag },
  { name: 'ID cards & printing', desc: 'Student and staff cards, diaries, certificates.', icon: Sparkles },
  { name: 'Books & stationery', desc: 'Textbooks, notebooks and kits, class-wise.', icon: BookOpen },
  { name: 'Courses & training', desc: 'Student courses, teacher training, workshops.', icon: GraduationCap },
  { name: 'Equipment & furniture', desc: 'Lab, sports, smart-class kits and furniture.', icon: Package },
  { name: 'Facilities & services', desc: 'Transport, canteen, security, CCTV and more.', icon: Building2 },
];

export default function Home() {
  const { data } = useQuery({
    queryKey: ['public-stats'],
    queryFn: () => api.get<{ schools: number; vendors: number; vacancies: number; applications: number }>('/public/stats'),
  });
  const stats = data?.data;

  return (
    <div>
      <section className="relative overflow-hidden bg-gradient-to-br from-brand-800 via-brand-700 to-emerald-600 text-white">
        <div className="mx-auto max-w-6xl px-4 py-20">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-medium">
              <ShieldCheck className="h-4 w-4" /> Verified vendors · Secure payments · Transparent hiring
            </span>
            <h1 className="mt-5 text-4xl font-bold leading-tight sm:text-5xl">
              Everything your school needs, in one place.
            </h1>
            <p className="mt-4 text-lg text-brand-50">
              Buy uniforms, ID cards, books and courses from verified vendors. Post vacancies and hire the right staff — all on one platform.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/jobs" className="inline-flex items-center gap-2 rounded-lg bg-white px-5 py-2.5 text-sm font-semibold text-brand-800 hover:bg-brand-50">
                <Briefcase className="h-4 w-4" /> Browse open jobs
              </Link>
              <Link to="/contact" className="inline-flex items-center gap-2 rounded-lg border border-white/40 px-5 py-2.5 text-sm font-semibold text-white hover:bg-white/10">
                Register your school <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
            <div className="mt-10 grid grid-cols-2 gap-6 sm:grid-cols-4">
              {[
                { label: 'Partner schools', value: stats?.schools ?? '—' },
                { label: 'Verified vendors', value: stats?.vendors ?? '—' },
                { label: 'Open vacancies', value: stats?.vacancies ?? '—' },
                { label: 'Applications', value: stats?.applications ?? '—' },
              ].map((s) => (
                <div key={s.label}>
                  <p className="text-2xl font-bold">{s.value}</p>
                  <p className="text-xs text-brand-100">{s.label}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-slate-900 sm:text-3xl">What schools can buy</h2>
          <p className="mt-2 text-slate-500">From everyday supplies to specialist services, sourced through approved vendors.</p>
        </div>
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((c) => (
            <div key={c.name} className="card p-6">
              <div className="grid h-11 w-11 place-items-center rounded-xl bg-brand-50 text-brand-700">
                <c.icon className="h-5 w-5" />
              </div>
              <h3 className="mt-4 font-semibold text-slate-900">{c.name}</h3>
              <p className="mt-1 text-sm text-slate-500">{c.desc}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-white py-16">
        <div className="mx-auto max-w-6xl px-4">
          <div className="text-center">
            <h2 className="text-2xl font-bold text-slate-900 sm:text-3xl">How it works</h2>
            <p className="mt-2 text-slate-500">A clear, tracked process from requirement to delivery and payment.</p>
          </div>
          <div className="mt-10 grid gap-6 md:grid-cols-4">
            {[
              { n: '01', title: 'Raise a requirement', desc: 'Schools list items, sizes, quantities and a deadline.' },
              { n: '02', title: 'Compare quotations', desc: 'Linked vendors quote transparently. Compare and accept.' },
              { n: '03', title: 'Track the order', desc: 'Production, dispatch and delivery, all tracked in one place.' },
              { n: '04', title: 'Pay securely', desc: 'Pay online. Commission is split automatically and vendors settle.' },
            ].map((s) => (
              <div key={s.n} className="relative rounded-2xl border border-slate-200 p-6">
                <span className="text-sm font-bold text-brand-600">{s.n}</span>
                <h3 className="mt-2 font-semibold text-slate-900">{s.title}</h3>
                <p className="mt-1 text-sm text-slate-500">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16">
        <div className="overflow-hidden rounded-3xl bg-slate-900 px-8 py-12 text-center text-white sm:px-16">
          <h2 className="text-2xl font-bold sm:text-3xl">Hiring? Post a vacancy today.</h2>
          <p className="mx-auto mt-3 max-w-xl text-slate-300">
            Reach thousands of candidates with a public job listing. Applications arrive in a simple pipeline — shortlist, interview and hire.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link to="/contact" className="rounded-lg bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-500">
              Post a job
            </Link>
            <Link to="/jobs" className="rounded-lg border border-white/30 px-5 py-2.5 text-sm font-semibold text-white hover:bg-white/10">
              See open jobs
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

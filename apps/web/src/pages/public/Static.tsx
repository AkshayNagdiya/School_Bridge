import { FormEvent, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  BadgeCheck,
  BookOpen,
  Building2,
  CheckCircle2,
  FileText,
  GraduationCap,
  Mail,
  Package,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Store,
  Users,
  Wallet,
} from 'lucide-react';
import { api } from '../../lib/api';
import { Button, Card, ErrorNote, Field, Input, SectionHeading, Select, Textarea } from '../../components/ui';

const serviceCategories = [
  { name: 'Uniforms', desc: 'Shirts, trousers, skirts, blazers, ties, socks, shoes, and PE kits with class-wise size breakups.', icon: ShoppingBag, points: ['Fabric and fit specifications', 'Size-wise quantity planning', 'Delivery and replacement terms'] },
  { name: 'ID cards & printing', desc: 'Student and staff ID cards, lanyards, report cards, diaries, certificates, and campus signage.', icon: Sparkles, points: ['Design and proof approval', 'Secure printing workflows', 'Bulk delivery timelines'] },
  { name: 'Books & stationery', desc: 'Textbooks, notebooks, workbooks, and complete class-ready stationery kits.', icon: BookOpen, points: ['Class-wise kit planning', 'Publisher and edition checks', 'Season-ready delivery'] },
  { name: 'Training & courses', desc: 'Teacher development, student skill programmes, workshops, and specialist learning support.', icon: GraduationCap, points: ['Outcome-led programme design', 'Trainer credentials', 'On-campus or online delivery'] },
  { name: 'Equipment & furniture', desc: 'Lab equipment, sports kits, smart-class tools, desks, benches, and campus furniture.', icon: Package, points: ['Specification comparison', 'Installation and warranty', 'Service and maintenance terms'] },
  { name: 'Facilities & services', desc: 'Transport, security, canteen, cleaning, CCTV, events, and day-to-day campus operations.', icon: Building2, points: ['Service-level expectations', 'Staff and safety checks', 'Recurring contract clarity'] },
];

export function About() {
  return (
    <div>
      <section className="relative overflow-hidden bg-ink-900 text-white">
        <div className="pointer-events-none absolute inset-0 bg-bridge-grid opacity-50" />
        <div className="pointer-events-none absolute -right-20 top-0 h-80 w-80 rounded-full bg-brand-500/20 blur-3xl" />
        <div className="relative mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
          <p className="eyebrow-light">About SchoolBridge</p>
          <h1 className="mt-4 max-w-4xl font-display text-4xl font-semibold leading-[1.05] tracking-[-0.03em] sm:text-5xl lg:text-6xl">Schools deserve better than scattered suppliers and <span className="italic text-marigold-300">informal hiring.</span></h1>
          <p className="mt-6 max-w-2xl text-base leading-7 text-white/60 sm:text-lg">SchoolBridge brings procurement and hiring into one accountable place — with verified participants, transparent records, and a process built around trust.</p>
          <div className="mt-9 flex flex-wrap gap-3">
            <Link to="/contact" className="btn-primary bg-marigold-400 text-ink-900 hover:bg-marigold-300">Talk to our team <ArrowRight className="h-4 w-4" /></Link>
            <Link to="/jobs" className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/10">Explore jobs</Link>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow="Why we exist"
            title="The gap between schools, suppliers, and teachers is usually a trust gap."
            description="Budgets get approved on WhatsApp. Quotes arrive in different formats. Candidates are contacted through personal numbers. Good decisions become hard to prove. SchoolBridge creates a shared record for every step."
          />
          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {[
              { title: 'For schools', desc: 'A clear view of what was requested, quoted, approved, delivered, and paid.', icon: Building2 },
              { title: 'For vendors', desc: 'A serious channel for school demand with transparent terms and settlement records.', icon: Store },
              { title: 'For educators', desc: 'A public, free way to find good school roles without exposing contact details too early.', icon: Users },
            ].map((c) => (
              <Card key={c.title} className="p-6">
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-brand-50 text-brand-700"><c.icon className="h-5 w-5" /></span>
                <h3 className="mt-5 font-semibold text-ink-900">{c.title}</h3>
                <p className="mt-2 text-sm leading-6 text-ink-500">{c.desc}</p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-white">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
            <div>
              <p className="eyebrow">Operating principles</p>
              <h2 className="mt-3 font-display text-3xl font-semibold tracking-[-0.02em] text-ink-900 sm:text-4xl">Trust is a product feature, not a tagline.</h2>
              <p className="mt-4 text-sm leading-7 text-ink-500">We design the platform so the right action is also the easiest action.</p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {[
                { title: 'Verification before visibility', desc: 'Schools and vendors are reviewed before participating in sensitive activity.', icon: BadgeCheck },
                { title: 'Records over recollection', desc: 'Quotes, approvals, offers, placements, and payments stay attached to the process.', icon: FileText },
                { title: 'Protected by default', desc: 'Candidate contact details and vendor conversations are not exposed unnecessarily.', icon: ShieldCheck },
                { title: 'Money with a memory', desc: 'Wallet activity, invoices, commissions, and settlements remain traceable.', icon: Wallet },
              ].map((p) => (
                <div key={p.title} className="rounded-2xl border border-ink-100 bg-paper p-5">
                  <p.icon className="h-5 w-5 text-brand-700" />
                  <h3 className="mt-3 font-semibold text-ink-900">{p.title}</h3>
                  <p className="mt-1.5 text-sm leading-6 text-ink-500">{p.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
          <p className="eyebrow justify-center">What we are not</p>
          <h2 className="mt-3 font-display text-3xl font-semibold sm:text-4xl">Not a school ERP. Not a directory. Not a lead marketplace.</h2>
          <p className="mx-auto mt-4 max-w-2xl text-sm leading-7 text-ink-500">SchoolBridge is an operating layer for school procurement and hiring. It does not manage students, fees, or attendance. It makes the school’s buying and employment decisions more transparent.</p>
          <Link to="/services" className="btn-primary mt-7 inline-flex">See what schools can source <ArrowRight className="h-4 w-4" /></Link>
        </div>
      </section>
    </div>
  );
}

export function Services() {
  return (
    <div>
      <section className="relative overflow-hidden border-b border-white/10 bg-ink-900 text-white">
        <div className="pointer-events-none absolute inset-0 bg-bridge-grid opacity-25" />
        <div className="pointer-events-none absolute inset-x-0 top-0 h-96 bg-[radial-gradient(ellipse_at_top,rgba(232,163,23,0.16),transparent_62%)]" />
        <div className="pointer-events-none absolute -right-40 top-0 h-96 w-96 rounded-full bg-brand-500/20 blur-[120px]" />
        <div className="relative mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
          <p className="inline-flex items-center gap-3 text-[11px] font-semibold uppercase tracking-[0.18em] text-white/50"><span className="h-px w-8 bg-marigold-400" /> For schools</p>
          <div className="mt-6 grid gap-8 lg:grid-cols-[1.2fr_0.8fr] lg:items-end">
            <div>
              <h1 className="max-w-3xl font-display text-4xl font-semibold leading-[1.02] tracking-[-0.04em] sm:text-5xl lg:text-6xl">Everything your campus needs, <span className="italic text-marigold-300">sourced with clarity.</span></h1>
              <p className="mt-5 max-w-2xl text-base leading-7 text-white/60">Raise one requirement across multiple categories. Verified vendors quote line by line. Your team compares, approves, tracks delivery, and pays with a clear record.</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/[0.06] p-5 backdrop-blur">
              <p className="text-sm font-semibold text-white">One requirement can include</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {['Uniforms', 'Printing', 'Books', 'Training', 'Furniture', 'Services'].map((x) => (
                  <span key={x} className="rounded-full border border-white/15 bg-white/[0.06] px-3 py-1 text-xs font-medium text-white/70">{x}</span>
                ))}
              </div>
              <Link to="/contact" className="link-arrow mt-4 inline-flex text-marigold-300">Start a conversation <ArrowRight className="h-4 w-4" /></Link>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHeading eyebrow="Categories" title="Built around how schools actually buy." description="Each category supports structured requirements, item-level quotes, and delivery tracking." />
          <div className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {serviceCategories.map((c) => (
              <Card key={c.name} className="flex h-full flex-col p-6">
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-brand-50 text-brand-700"><c.icon className="h-5 w-5" /></span>
                <h2 className="mt-5 text-lg font-semibold text-ink-900">{c.name}</h2>
                <p className="mt-2 text-sm leading-6 text-ink-500">{c.desc}</p>
                <ul className="mt-5 space-y-2">
                  {c.points.map((p) => (
                    <li key={p} className="flex items-start gap-2 text-xs text-ink-600"><CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-600" /> {p}</li>
                  ))}
                </ul>
                <Link to="/contact" className="link-arrow mt-auto pt-5 text-xs">Request a quote <ArrowRight className="h-3.5 w-3.5" /></Link>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-ink-900 text-white">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <div className="grid gap-10 lg:grid-cols-2 lg:items-center">
            <div>
              <p className="eyebrow-light">Procurement flow</p>
              <h2 className="mt-3 font-display text-3xl font-semibold sm:text-4xl">From requirement to delivery, nothing gets lost.</h2>
              <p className="mt-4 text-sm leading-7 text-white/55">Schools raise requirements. Vendors quote. Both sides see the same terms, milestones, and payment status.</p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {[
                ['01', 'Raise', 'Items, sizes, quantities, deadline'],
                ['02', 'Compare', 'Line-item quotations and terms'],
                ['03', 'Track', 'Production, dispatch, delivery'],
                ['04', 'Pay', 'Invoices, commission, settlement'],
              ].map(([n, title, desc]) => (
                <div key={n} className="rounded-2xl border border-white/10 bg-white/[0.04] p-5">
                  <span className="font-display text-xl font-semibold text-marigold-300">{n}</span>
                  <p className="mt-2 font-semibold text-white">{title}</p>
                  <p className="mt-1 text-xs leading-5 text-white/45">{desc}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
          <h2 className="font-display text-3xl font-semibold sm:text-4xl">Bring your next requirement to a better process.</h2>
          <p className="mx-auto mt-3 max-w-xl text-sm leading-7 text-ink-500">Tell us what your school needs. We will help you get started with verified vendors and transparent quotations.</p>
          <Link to="/contact" className="btn-primary mt-6 inline-flex">Register your school <ArrowRight className="h-4 w-4" /></Link>
        </div>
      </section>
    </div>
  );
}

export function Contact() {
  const [params] = useSearchParams();
  const initialType = params.get('type') === 'vendor' ? 'VENDOR_INTEREST' : params.get('type') === 'school' ? 'SCHOOL_INTEREST' : 'CONTACT';
  const [form, setForm] = useState({ type: initialType, name: '', email: '', phone: '', organisation: '', message: '' });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  function update(key: keyof typeof form, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await api.post('/public/enquiries', form);
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send your message');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <section className="relative overflow-hidden border-b border-white/10 bg-ink-900 text-white">
        <div className="pointer-events-none absolute inset-0 bg-bridge-grid opacity-25" />
        <div className="pointer-events-none absolute inset-x-0 top-0 h-80 bg-[radial-gradient(ellipse_at_top,rgba(232,163,23,0.16),transparent_62%)]" />
        <div className="relative mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
          <p className="inline-flex items-center gap-3 text-[11px] font-semibold uppercase tracking-[0.18em] text-white/50"><span className="h-px w-8 bg-marigold-400" /> Contact</p>
          <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_1fr] lg:items-end">
            <div>
              <h1 className="font-display text-4xl font-semibold leading-[1.02] tracking-[-0.04em] sm:text-5xl lg:text-6xl">Let’s build a better process for your <span className="italic text-marigold-300">school.</span></h1>
              <p className="mt-5 max-w-xl text-base leading-7 text-white/60">Tell us whether you are a school, a vendor, or an educator. We will point you to the right next step.</p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {[
                { title: 'For schools', desc: 'Procurement, hiring, and platform onboarding.', icon: Building2 },
                { title: 'For vendors', desc: 'Catalogue, requirements, and settlement terms.', icon: Store },
              ].map((c) => (
                <div key={c.title} className="rounded-2xl border border-white/10 bg-white/[0.06] p-4 backdrop-blur">
                  <c.icon className="h-5 w-5 text-marigold-300" />
                  <p className="mt-3 text-sm font-semibold text-white">{c.title}</p>
                  <p className="mt-1 text-xs leading-5 text-white/55">{c.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="section pt-10 sm:pt-12">
        <div className="mx-auto grid max-w-7xl gap-6 px-4 sm:px-6 lg:grid-cols-[1fr_340px] lg:px-8">
          <Card className="p-6 sm:p-8">
            {done ? (
              <div className="py-12 text-center">
                <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-brand-50 text-brand-700"><CheckCircle2 className="h-7 w-7" /></span>
                <h2 className="mt-5 font-display text-2xl font-semibold">Message received.</h2>
                <p className="mt-2 text-sm text-ink-500">Our team will get back to you shortly. Thank you for reaching out.</p>
              </div>
            ) : (
              <>
                <h2 className="font-display text-2xl font-semibold text-ink-900">Send us a message</h2>
                <p className="mt-1 text-sm text-ink-500">We usually respond within one working day.</p>
                <form onSubmit={onSubmit} className="mt-6 space-y-4">
                  {error && <ErrorNote>{error}</ErrorNote>}
                  <Field label="I am…">
                    <Select value={form.type} onChange={(e) => update('type', e.target.value)}>
                      <option value="CONTACT">General enquiry</option>
                      <option value="SCHOOL_INTEREST">A school — register interest</option>
                      <option value="VENDOR_INTEREST">A vendor — register interest</option>
                    </Select>
                  </Field>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Name"><Input required value={form.name} onChange={(e) => update('name', e.target.value)} /></Field>
                    <Field label="Email"><Input type="email" required value={form.email} onChange={(e) => update('email', e.target.value)} /></Field>
                    <Field label="Phone"><Input value={form.phone} onChange={(e) => update('phone', e.target.value)} /></Field>
                    <Field label="Organisation"><Input value={form.organisation} onChange={(e) => update('organisation', e.target.value)} /></Field>
                  </div>
                  <Field label="Message"><Textarea rows={5} required value={form.message} onChange={(e) => update('message', e.target.value)} placeholder="Tell us what you need help with." /></Field>
                  <Button type="submit" loading={submitting}>Send message <ArrowRight className="h-4 w-4" /></Button>
                </form>
              </>
            )}
          </Card>

          <aside className="space-y-4">
            <Card className="p-5">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-ink-400">How we respond</p>
              <div className="mt-4 space-y-3 text-sm text-ink-600">
                <p className="flex items-start gap-2.5"><Mail className="mt-0.5 h-4 w-4 shrink-0 text-brand-700" /> Use the form for school, vendor, or teacher enquiries.</p>
                <p className="flex items-start gap-2.5"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand-700" /> We reply within one working day on business days.</p>
                <p className="flex items-start gap-2.5"><Building2 className="mt-0.5 h-4 w-4 shrink-0 text-brand-700" /> Personal phone numbers and home addresses are not published.</p>
              </div>
            </Card>
            <Card className="bg-ink-900 p-5 text-white">
              <ShieldCheck className="h-5 w-5 text-marigold-300" />
              <p className="mt-3 font-semibold">A safer default</p>
              <p className="mt-1.5 text-sm leading-6 text-white/55">Do not include candidate contact details or sensitive documents in the contact form. We will use the proper workflow.</p>
            </Card>
          </aside>
        </div>
      </section>
    </div>
  );
}

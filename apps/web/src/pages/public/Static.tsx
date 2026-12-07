import { FormEvent, useState } from 'react';
import { CheckCircle2, Mail, MapPin, Phone } from 'lucide-react';
import { api } from '../../lib/api';
import { Button, Card, ErrorNote, Field, Input, Select, Textarea } from '../../components/ui';

export function About() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12">
      <h1 className="text-3xl font-bold text-slate-900">About SchoolBridge</h1>
      <p className="mt-4 text-lg text-slate-600">
        SchoolBridge connects schools with verified vendors for uniforms, ID cards, books, courses, equipment and services — and gives schools a public hiring channel.
      </p>
      <div className="mt-8 grid gap-5 sm:grid-cols-3">
        {[
          { title: 'Built for schools', desc: 'Procurement with quotations, tracked orders and transparent payments.' },
          { title: 'Fair for vendors', desc: 'A steady pipeline of school requirements with clear commission terms.' },
          { title: 'Open hiring', desc: 'Vacancies are public. Anyone can apply as a guest, no account needed.' },
        ].map((c) => (
          <Card key={c.title} className="p-6">
            <h3 className="font-semibold text-slate-900">{c.title}</h3>
            <p className="mt-2 text-sm text-slate-500">{c.desc}</p>
          </Card>
        ))}
      </div>
      <p className="mt-10 text-sm text-slate-500">
        This is not a school management system. There are no students, fees or attendance in the platform — the school is a buyer and an employer.
      </p>
    </div>
  );
}

export function Services() {
  const items = [
    ['Uniforms', 'Shirts, pants, skirts, blazers, ties, socks, shoes and PE kits with size-wise quantities.'],
    ['ID cards and printing', 'Student and staff ID cards, lanyards, report cards, diaries and certificates.'],
    ['Books and stationery', 'Textbooks, notebooks, stationery kits arranged class-wise.'],
    ['Courses and training', 'Student skill courses, teacher training and workshops, online or offline.'],
    ['Equipment and furniture', 'Lab and sports equipment, smart-class kits, desks and benches.'],
    ['Facilities and services', 'Transport, canteen, security, CCTV, cleaning and event management.'],
    ['Other supplies', 'Bags, bottles, trophies and any other school item.'],
  ];
  return (
    <div className="mx-auto max-w-4xl px-4 py-12">
      <h1 className="text-3xl font-bold text-slate-900">What schools can buy</h1>
      <p className="mt-2 text-slate-500">One requirement can contain many categories. Vendors quote line by line.</p>
      <div className="mt-8 divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">
        {items.map(([title, desc]) => (
          <div key={title} className="p-5">
            <h3 className="font-semibold text-slate-900">{title}</h3>
            <p className="mt-1 text-sm text-slate-500">{desc}</p>
          </div>
        ))}
      </div>
      <div className="mt-8 rounded-2xl bg-brand-50 p-6 text-center">
        <p className="text-brand-800">Want to supply schools? Register your school or vendor interest.</p>
        <a href="/contact" className="btn-primary mt-4 inline-flex">Register your interest</a>
      </div>
    </div>
  );
}

export function Contact() {
  const [form, setForm] = useState({ type: 'CONTACT', name: '', email: '', phone: '', organisation: '', message: '' });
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
    <div className="mx-auto max-w-4xl px-4 py-12">
      <h1 className="text-3xl font-bold text-slate-900">Contact us</h1>
      <p className="mt-2 text-slate-500">Questions, partnerships or demo requests — send us a message.</p>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_300px]">
        <Card className="p-6">
          {done ? (
            <div className="py-10 text-center">
              <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-500" />
              <p className="mt-3 font-semibold text-slate-900">Thank you!</p>
              <p className="mt-1 text-sm text-slate-500">Our team will get back to you shortly.</p>
            </div>
          ) : (
            <form onSubmit={onSubmit} className="space-y-4">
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
              <Field label="Message"><Textarea rows={5} required value={form.message} onChange={(e) => update('message', e.target.value)} /></Field>
              <Button type="submit" loading={submitting}>Send message</Button>
            </form>
          )}
        </Card>
        <div className="space-y-4">
          <Card className="p-5">
            <div className="flex items-center gap-2 text-slate-700"><Mail className="h-4 w-4" /> hello@schoolbridge.example</div>
            <div className="mt-3 flex items-center gap-2 text-slate-700"><Phone className="h-4 w-4" /> +91 90000 00000</div>
            <div className="mt-3 flex items-center gap-2 text-slate-700"><MapPin className="h-4 w-4" /> Jaipur, India</div>
          </Card>
        </div>
      </div>
    </div>
  );
}

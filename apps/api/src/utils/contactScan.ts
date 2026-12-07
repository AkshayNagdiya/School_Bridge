const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const OBFUSCATED_EMAIL_RE = /\b[A-Z0-9._%+-]+\s*(?:\[at\]|\(at\)|\sat\s)\s*[A-Z0-9.-]+\s*(?:\[dot\]|\(dot\)|\sdot\s|\.)\s*[A-Z]{2,}\b/gi;
const PHONE_RE = /(?:\+?91[\s-]?)?(?:0[\s-]?)?[6-9](?:[\s-]?\d){9}\b/g;
const UPI_RE = /\b[a-zA-Z0-9._-]{2,}@(?:okaxis|oksbi|okhdfcbank|okicici|paytm|ybl|upi|apl)\b/gi;
const URL_RE = /\b(?:https?:\/\/|www\.)[^\s]+/gi;
const CHANNEL_RE = /\b(?:whatsapp|telegram|signal|instagram|facebook|linkedin|skype|zoom|meet\.google|discord|snapchat|twitter)\b/gi;
const HANDLE_RE = /(?<![\w@.])@[a-zA-Z][a-zA-Z0-9_]{3,31}\b/g;

export interface ContactMatch {
  label: string;
  value: string;
}

export function scanContactDetails(text: string | null | undefined): ContactMatch[] {
  if (!text) return [];
  const matches: ContactMatch[] = [];
  const add = (label: string, re: RegExp) => {
    re.lastIndex = 0;
    for (const m of text.matchAll(re)) matches.push({ label, value: m[0] });
  };
  add('email', EMAIL_RE);
  add('email', OBFUSCATED_EMAIL_RE);
  add('phone', PHONE_RE);
  add('upi', UPI_RE);
  add('url', URL_RE);
  add('channel', CHANNEL_RE);
  add('handle', HANDLE_RE);
  const unique = new Map<string, ContactMatch>();
  for (const m of matches) unique.set(`${m.label}:${m.value.toLowerCase().replace(/\s+/g, '')}`, m);
  return [...unique.values()];
}

export function scanNested(value: unknown): ContactMatch[] {
  const matches: ContactMatch[] = [];
  const visit = (v: unknown) => {
    if (v == null) return;
    if (typeof v === 'string') matches.push(...scanContactDetails(v));
    else if (Array.isArray(v)) v.forEach(visit);
    else if (typeof v === 'object') Object.values(v as Record<string, unknown>).forEach(visit);
  };
  visit(value);
  return matches;
}

export function redactContactDetails(text: string | null | undefined): string {
  if (!text) return text ?? '';
  return text
    .replace(EMAIL_RE, '[hidden]')
    .replace(OBFUSCATED_EMAIL_RE, '[hidden]')
    .replace(PHONE_RE, '[hidden]')
    .replace(UPI_RE, '[hidden]')
    .replace(URL_RE, '[hidden]')
    .replace(HANDLE_RE, '[hidden]');
}

export function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!domain) return '***';
  return `${local.slice(0, 1)}***@${domain}`;
}

export function maskPhone(phone: string | null | undefined): string {
  if (!phone) return '';
  const digits = phone.replace(/\D/g, '');
  return `******${digits.slice(-4)}`;
}

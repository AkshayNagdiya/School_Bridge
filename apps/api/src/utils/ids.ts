import crypto from 'crypto';

export function randomCode(prefix: string, digits = 8): string {
  const n = crypto.randomInt(0, 10 ** digits);
  return `${prefix}-${String(n).padStart(digits, '0')}`;
}

export function dateStamp(d = new Date()): string {
  return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
}

export function orderNumber(): string {
  return `ORD-${dateStamp()}-${crypto.randomInt(1000, 9999)}`;
}

export function invoiceNumber(): string {
  return `INV-${dateStamp()}-${crypto.randomInt(1000, 9999)}`;
}

export function referenceCode(): string {
  return randomCode('APP', 7);
}

export function slugify(input: string): string {
  const base = input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
  return `${base}-${crypto.randomInt(1000, 9999)}`;
}

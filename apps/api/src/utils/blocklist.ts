import { prisma } from '../config/db';

export async function isValueBlocked(type: 'EMAIL' | 'PHONE' | 'IP', value: string): Promise<boolean> {
  if (!value) return false;
  const entry = await prisma.blocklist.findFirst({ where: { type, value } });
  return Boolean(entry);
}

export async function checkApplicantBlocked(email: string, phone?: string, ip?: string) {
  const checks: Array<Promise<boolean>> = [
    isValueBlocked('EMAIL', email),
    phone ? isValueBlocked('PHONE', phone) : Promise.resolve(false),
    ip ? isValueBlocked('IP', ip) : Promise.resolve(false),
  ];
  const results = await Promise.all(checks);
  return results.some(Boolean);
}

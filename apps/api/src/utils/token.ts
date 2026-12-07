import crypto from 'crypto';
import jwt, { SignOptions } from 'jsonwebtoken';
import { env } from '../config/env';

export interface AccessPayload {
  sub: string;
  role: string;
  email: string;
  name: string;
  schoolId?: string | null;
  vendorId?: string | null;
  ver: number;
  impersonatedBy?: string;
  impersonationMode?: string;
  sessionId?: string;
}

export function signAccessToken(payload: AccessPayload): string {
  return jwt.sign(payload, env.JWT_ACCESS_SECRET, {
    expiresIn: env.ACCESS_TTL,
  } as SignOptions);
}

export function verifyAccessToken(token: string): AccessPayload {
  return jwt.verify(token, env.JWT_ACCESS_SECRET) as AccessPayload;
}

export function generateOpaqueToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function parseDurationToMs(input: string): number {
  const match = /^(\d+)\s*([smhd])$/.exec(input.trim());
  if (!match) return 7 * 24 * 60 * 60 * 1000;
  const value = Number(match[1]);
  const unit = match[2];
  const map: Record<string, number> = { s: 1000, m: 60000, h: 3600000, d: 86400000 };
  return value * (map[unit] ?? 86400000);
}

export function refreshExpiryDate(): Date {
  return new Date(Date.now() + parseDurationToMs(env.REFRESH_TTL));
}

import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';

const uploadRoot = path.resolve(process.cwd(), env.UPLOAD_DIR);

function ensureDir(dir: string) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

export interface SavedFile {
  key: string;
  url: string;
  size: number;
  mimetype: string;
}

export async function saveUploadedFile(
  buffer: Buffer,
  originalName: string,
  folder: string,
  mimetype: string,
): Promise<SavedFile> {
  const safeName = originalName.replace(/[^a-zA-Z0-9._-]/g, '_');
  const key = `${folder}/${crypto.randomUUID()}-${safeName}`;
  const fullPath = path.join(uploadRoot, key);
  ensureDir(path.dirname(fullPath));
  await fs.promises.writeFile(fullPath, buffer);
  return {
    key,
    url: `/uploads/${key}`,
    size: buffer.length,
    mimetype,
  };
}

export function buildKey(folder: string, originalName: string): string {
  const safeName = originalName.replace(/[^a-zA-Z0-9._-]/g, '_');
  return `${folder}/${crypto.randomUUID()}-${safeName}`;
}

export async function saveAtKey(buffer: Buffer, key: string): Promise<void> {
  const fullPath = resolveKeyPath(key);
  ensureDir(path.dirname(fullPath));
  await fs.promises.writeFile(fullPath, buffer);
}

export function resolveKeyPath(key: string): string {
  const fullPath = path.resolve(uploadRoot, key);
  if (!fullPath.startsWith(uploadRoot)) {
    throw new Error('Invalid file key');
  }
  return fullPath;
}

export function fileExists(key: string): boolean {
  try {
    return fs.existsSync(resolveKeyPath(key));
  } catch {
    return false;
  }
}

export function createSignedFileUrl(key: string, expiresInSeconds = 300): string {
  const token = jwt.sign({ key, purpose: 'file' }, env.JWT_ACCESS_SECRET, {
    expiresIn: expiresInSeconds,
  });
  return `${env.API_URL}/api/v1/files/${encodeURIComponent(key)}?token=${token}`;
}

export function verifyFileToken(token: string): string | null {
  try {
    const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET) as { key: string; purpose: string };
    if (decoded.purpose !== 'file') return null;
    return decoded.key;
  } catch {
    return null;
  }
}

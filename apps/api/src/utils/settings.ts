import { prisma } from '../config/db';

type Cached<T> = { value: T; at: number };
const cache = new Map<string, Cached<unknown>>();
const TTL_MS = 10_000;

function readCache<T>(key: string): T | undefined {
  const hit = cache.get(key);
  if (!hit) return undefined;
  if (Date.now() - hit.at > TTL_MS) {
    cache.delete(key);
    return undefined;
  }
  return hit.value as T;
}

function writeCache<T>(key: string, value: T): T {
  cache.set(key, { value, at: Date.now() });
  return value;
}

export function invalidateSetting(key: string): void {
  cache.delete(`setting:${key}`);
}

export function invalidateFeatureFlag(key: string): void {
  for (const k of [...cache.keys()]) if (k.startsWith(`flag:${key}:`)) cache.delete(k);
}

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  const cached = readCache<T>(`setting:${key}`);
  if (cached !== undefined) return cached;
  const row = await prisma.systemSetting.findUnique({ where: { key } });
  const value = row ? (row.value as T) : fallback;
  return writeCache(`setting:${key}`, value);
}

export async function isMaintenanceEnabled(): Promise<{ enabled: boolean; message?: string }> {
  const value = await getSetting<{ enabled?: boolean; message?: string }>('maintenance', { enabled: false });
  return { enabled: Boolean(value.enabled), message: value.message };
}

export async function isFeatureEnabled(key: string, scopeId?: string | null): Promise<boolean> {
  const cacheKey = `flag:${key}:${scopeId ?? 'global'}`;
  const cached = readCache<boolean>(cacheKey);
  if (cached !== undefined) return cached;
  const rows = await prisma.featureFlag.findMany({
    where: {
      key,
      OR: [{ scope: 'GLOBAL' }, ...(scopeId ? [{ scopeId } as never] : [])],
    },
  });
  if (rows.length === 0) return writeCache(cacheKey, true);
  const scoped = scopeId ? rows.find((r) => r.scopeId === scopeId) : undefined;
  const global = rows.find((r) => r.scope === 'GLOBAL');
  return writeCache(cacheKey, (scoped ?? global)?.enabled ?? true);
}

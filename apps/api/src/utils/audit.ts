import { Request } from 'express';
import { prisma } from '../config/db';
import { logger } from '../config/logger';

export interface AuditInput {
  req?: Request;
  actorId?: string | null;
  role?: string | null;
  action: string;
  entity: string;
  entityId?: string | null;
  before?: unknown;
  after?: unknown;
}

export async function writeAudit(input: AuditInput): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        actorId: input.actorId ?? input.req?.user?.id ?? null,
        role: input.role ?? input.req?.user?.role ?? null,
        action: input.action,
        entity: input.entity,
        entityId: input.entityId ?? null,
        before: input.before === undefined ? undefined : (input.before as object),
        after: input.after === undefined ? undefined : (input.after as object),
        ip: input.req?.ip,
        userAgent: input.req?.headers['user-agent'],
      },
    });
  } catch (err) {
    logger.error({ err }, 'failed to write audit log');
  }
}

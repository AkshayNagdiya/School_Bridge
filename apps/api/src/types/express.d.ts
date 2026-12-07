import type { Role } from '@prisma/client';

declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        role: Role;
        email: string;
        name: string;
        schoolId?: string | null;
        vendorId?: string | null;
        permissions?: string[];
        impersonatedBy?: string;
        impersonationMode?: string;
      };
    }
  }
}

export {};

export type Role = 'SUPER_ADMIN' | 'ADMIN' | 'SCHOOL_ADMIN' | 'VENDOR_OWNER' | 'VENDOR_STAFF';

export interface User {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  role: Role;
  schoolId?: string | null;
  vendorId?: string | null;
  isEmailVerified?: boolean;
  twoFactorEnabled?: boolean;
}

export interface NotificationItem {
  id: string;
  type: string;
  title: string;
  body?: string;
  link?: string;
  isRead: boolean;
  createdAt: string;
}

export interface Meta {
  page: number;
  limit: number;
  total: number;
  totalPages?: number;
  unread?: number;
}

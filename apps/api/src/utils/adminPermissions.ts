import { prisma } from '../config/db';

export const ADMIN_PERMISSIONS = {
  DASHBOARD: 'view_dashboard',
  SCHOOLS: 'manage_schools',
  VENDORS: 'manage_vendors',
  LINKS: 'manage_links',
  COMMERCE: 'manage_commerce',
  VACANCIES: 'manage_vacancies',
  USERS: 'manage_users',
  ACCESS: 'manage_access',
  ADMINS: 'manage_admins',
  CMS: 'manage_cms',
  SETTINGS: 'manage_settings',
  AUDIT: 'view_audit',
  REPORTS: 'view_reports',
  PLACEMENTS: 'manage_placements',
} as const;

export const ALL_ADMIN_PERMISSIONS = Object.values(ADMIN_PERMISSIONS);

export async function loadAdminPermissions(adminId: string): Promise<string[]> {
  const rows = await prisma.adminPermission.findMany({ where: { adminId }, select: { permission: true } });
  return rows.map((r) => r.permission);
}

export function hasAdminPermission(permissions: string[] | undefined, permission: string): boolean {
  if (!permissions) return false;
  return permissions.includes(permission) || permissions.includes('*') || permissions.includes('all');
}

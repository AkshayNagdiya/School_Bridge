import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useState } from 'react';
import {
  BarChart3,
  Briefcase,
  Building2,
  ClipboardList,
  FileText,
  GraduationCap,
  LayoutDashboard,
  Link2,
  LogOut,
  Menu,
  MessageSquare,
  Package,
  Percent,
  Receipt,
  ScrollText,
  Settings,
  ShieldCheck,
  ShoppingCart,
  Store,
  Users,
  Wallet,
  X,
  type LucideIcon,
} from 'lucide-react';
import { authLanding, useAuth } from '../store/auth';
import { cn } from '../components/ui';
import NotificationBell from '../components/NotificationBell';
import type { Role } from '../lib/types';

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
}

const NAV: Record<'admin' | 'school' | 'vendor', { title: string; items: NavItem[] }> = {
  admin: {
    title: 'Admin Panel',
    items: [
      { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
      { to: '/admin/schools', label: 'Schools', icon: Building2 },
      { to: '/admin/vendors', label: 'Vendors', icon: Store },
      { to: '/admin/links', label: 'School–Vendor Links', icon: Link2 },
      { to: '/admin/orders', label: 'Orders', icon: ShoppingCart },
      { to: '/admin/vacancies', label: 'Vacancies', icon: Briefcase },
      { to: '/admin/applications', label: 'Applications', icon: ClipboardList },
      { to: '/admin/placements', label: 'Placements', icon: Briefcase },
      { to: '/admin/hiring-risk', label: 'Hiring Risk', icon: ShieldCheck },
      { to: '/admin/school-wallets', label: 'School Wallets', icon: Wallet },
      { to: '/admin/enquiries', label: 'Enquiries', icon: MessageSquare },
      { to: '/admin/commission', label: 'Commission', icon: Percent },
      { to: '/admin/settlements', label: 'Settlements', icon: Wallet },
      { to: '/admin/transactions', label: 'Transactions', icon: Receipt },
      { to: '/admin/access', label: 'Access & Blocks', icon: ShieldCheck },
      { to: '/admin/admins', label: 'Admins', icon: Users },
      { to: '/admin/users', label: 'All Users', icon: Users },
      { to: '/admin/cms', label: 'Website CMS', icon: FileText },
      { to: '/admin/system', label: 'System Settings', icon: Settings },
      { to: '/admin/audit', label: 'Audit Logs', icon: ScrollText },
      { to: '/admin/reports', label: 'Reports', icon: BarChart3 },
    ],
  },
  school: {
    title: 'School Panel',
    items: [
      { to: '/school', label: 'Dashboard', icon: LayoutDashboard, end: true },
      { to: '/school/vendors', label: 'Vendors', icon: Store },
      { to: '/school/requirements', label: 'Requirements', icon: ClipboardList },
      { to: '/school/orders', label: 'Orders', icon: ShoppingCart },
      { to: '/school/invoices', label: 'Invoices', icon: Receipt },
      { to: '/school/vacancies', label: 'Vacancies', icon: Briefcase },
      { to: '/school/applications', label: 'Applications', icon: Users },
      { to: '/school/placements', label: 'Placements', icon: Briefcase },
      { to: '/school/wallet', label: 'Hiring Wallet', icon: Wallet },
      { to: '/school/messages', label: 'Messages', icon: MessageSquare },
      { to: '/school/profile', label: 'Profile', icon: Settings },
    ],
  },
  vendor: {
    title: 'Vendor Panel',
    items: [
      { to: '/vendor', label: 'Dashboard', icon: LayoutDashboard, end: true },
      { to: '/vendor/catalog', label: 'Catalog', icon: Package },
      { to: '/vendor/schools', label: 'Schools', icon: Building2 },
      { to: '/vendor/requirements', label: 'Requirements', icon: ClipboardList },
      { to: '/vendor/quotations', label: 'Quotations', icon: FileText },
      { to: '/vendor/orders', label: 'Orders', icon: ShoppingCart },
      { to: '/vendor/earnings', label: 'Earnings', icon: Wallet },
      { to: '/vendor/settlements', label: 'Settlements', icon: Receipt },
      { to: '/vendor/messages', label: 'Messages', icon: MessageSquare },
      { to: '/vendor/profile', label: 'Profile', icon: Settings },
    ],
  },
};

function areaForRole(role: Role): 'admin' | 'school' | 'vendor' {
  if (role === 'ADMIN' || role === 'SUPER_ADMIN') return 'admin';
  if (role === 'SCHOOL_ADMIN') return 'school';
  return 'vendor';
}

export default function PanelLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const area = areaForRole(user?.role ?? 'SCHOOL_ADMIN');
  const nav = NAV[area];

  async function handleLogout() {
    await logout();
    navigate('/login');
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-40 w-64 border-r border-slate-200 bg-white transition-transform lg:translate-x-0',
          open ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-200 px-4">
          <Link to="/" className="flex items-center gap-2">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-700 text-white">
              <GraduationCap className="h-4 w-4" />
            </span>
            <div>
              <p className="text-sm font-semibold leading-tight text-slate-900">SchoolBridge</p>
              <p className="text-[11px] text-slate-400">{nav.title}</p>
            </div>
          </Link>
          <button className="lg:hidden" onClick={() => setOpen(false)}>
            <X className="h-5 w-5 text-slate-500" />
          </button>
        </div>
        <nav className="flex flex-col gap-0.5 overflow-y-auto px-3 py-4" style={{ maxHeight: 'calc(100vh - 4rem)' }}>
          {nav.items.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setOpen(false)}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium',
                  isActive ? 'bg-brand-50 text-brand-800' : 'text-slate-600 hover:bg-slate-100',
                )
              }
            >
              <item.icon className="h-4 w-4" />
              {item.label}
            </NavLink>
          ))}
          <div className="mt-2 border-t border-slate-100 pt-2">
            <Link to="/" className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-slate-500 hover:bg-slate-100">
              <GraduationCap className="h-4 w-4" /> Public website
            </Link>
          </div>
        </nav>
      </aside>

      {open && <div className="fixed inset-0 z-30 bg-slate-900/30 lg:hidden" onClick={() => setOpen(false)} />}

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4">
          <div className="flex items-center gap-3">
            <button className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 lg:hidden" onClick={() => setOpen(true)}>
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <p className="text-sm font-semibold text-slate-800">{user?.name}</p>
              <p className="text-xs text-slate-400">{user?.role.replace(/_/g, ' ')}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <NotificationBell />
            <Link to={authLanding(user?.role ?? 'SCHOOL_ADMIN')} className="hidden text-sm text-slate-500 hover:text-brand-700 sm:block">
              {user?.email}
            </Link>
            <button onClick={handleLogout} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-50">
              <LogOut className="h-4 w-4" /> Logout
            </button>
          </div>
        </header>
        <main className="mx-auto max-w-7xl px-4 py-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

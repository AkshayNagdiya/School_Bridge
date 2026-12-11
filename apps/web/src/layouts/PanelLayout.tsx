import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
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
import { Avatar, cn } from '../components/ui';
import NotificationBell from '../components/NotificationBell';
import { Wordmark } from '../components/Brand';
import type { Role } from '../lib/types';

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
}

interface NavGroup {
  label?: string;
  items: NavItem[];
}

const NAV: Record<'admin' | 'school' | 'vendor', { title: string; groups: NavGroup[] }> = {
  admin: {
    title: 'Admin Panel',
    groups: [
      {
        items: [{ to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true }],
      },
      {
        label: 'Commerce',
        items: [
          { to: '/admin/orders', label: 'Orders', icon: ShoppingCart },
          { to: '/admin/transactions', label: 'Transactions', icon: Receipt },
          { to: '/admin/commission', label: 'Commission', icon: Percent },
          { to: '/admin/settlements', label: 'Settlements', icon: Wallet },
        ],
      },
      {
        label: 'Network',
        items: [
          { to: '/admin/schools', label: 'Schools', icon: Building2 },
          { to: '/admin/vendors', label: 'Vendors', icon: Store },
          { to: '/admin/links', label: 'School–Vendor Links', icon: Link2 },
        ],
      },
      {
        label: 'Hiring',
        items: [
          { to: '/admin/vacancies', label: 'Vacancies', icon: Briefcase },
          { to: '/admin/applications', label: 'Applications', icon: ClipboardList },
          { to: '/admin/placements', label: 'Placements', icon: Briefcase },
          { to: '/admin/hiring-risk', label: 'Hiring Risk', icon: ShieldCheck },
          { to: '/admin/school-wallets', label: 'School Wallets', icon: Wallet },
        ],
      },
      {
        label: 'Trust & system',
        items: [
          { to: '/admin/access', label: 'Access & Blocks', icon: ShieldCheck },
          { to: '/admin/users', label: 'All Users', icon: Users },
          { to: '/admin/admins', label: 'Admins', icon: Users },
          { to: '/admin/enquiries', label: 'Enquiries', icon: MessageSquare },
          { to: '/admin/cms', label: 'Website CMS', icon: FileText },
          { to: '/admin/reports', label: 'Reports', icon: BarChart3 },
          { to: '/admin/audit', label: 'Audit Logs', icon: ScrollText },
          { to: '/admin/system', label: 'System Settings', icon: Settings },
        ],
      },
    ],
  },
  school: {
    title: 'School Panel',
    groups: [
      {
        items: [{ to: '/school', label: 'Overview', icon: LayoutDashboard, end: true }],
      },
      {
        label: 'Procurement',
        items: [
          { to: '/school/vendors', label: 'Vendors', icon: Store },
          { to: '/school/requirements', label: 'Requirements', icon: ClipboardList },
          { to: '/school/orders', label: 'Orders', icon: ShoppingCart },
          { to: '/school/invoices', label: 'Invoices', icon: Receipt },
        ],
      },
      {
        label: 'Hiring',
        items: [
          { to: '/school/vacancies', label: 'Vacancies', icon: Briefcase },
          { to: '/school/applications', label: 'Applications', icon: Users },
          { to: '/school/placements', label: 'Placements', icon: Briefcase },
          { to: '/school/wallet', label: 'Hiring Wallet', icon: Wallet },
        ],
      },
      {
        label: 'Workspace',
        items: [
          { to: '/school/messages', label: 'Messages', icon: MessageSquare },
          { to: '/school/profile', label: 'Profile', icon: Settings },
        ],
      },
    ],
  },
  vendor: {
    title: 'Vendor Panel',
    groups: [
      {
        items: [{ to: '/vendor', label: 'Overview', icon: LayoutDashboard, end: true }],
      },
      {
        label: 'Growth',
        items: [
          { to: '/vendor/catalog', label: 'Catalog', icon: Package },
          { to: '/vendor/schools', label: 'Schools', icon: Building2 },
          { to: '/vendor/requirements', label: 'Requirements', icon: ClipboardList },
          { to: '/vendor/quotations', label: 'Quotations', icon: FileText },
        ],
      },
      {
        label: 'Orders & money',
        items: [
          { to: '/vendor/orders', label: 'Orders', icon: ShoppingCart },
          { to: '/vendor/earnings', label: 'Earnings', icon: Wallet },
          { to: '/vendor/settlements', label: 'Settlements', icon: Receipt },
        ],
      },
      {
        label: 'Workspace',
        items: [
          { to: '/vendor/messages', label: 'Messages', icon: MessageSquare },
          { to: '/vendor/profile', label: 'Profile', icon: Settings },
        ],
      },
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
  const location = useLocation();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open]);

  const area = areaForRole(user?.role ?? 'SCHOOL_ADMIN');
  const nav = NAV[area];
  const allItems = nav.groups.flatMap((g) => g.items);
  const current = [...allItems].sort((a, b) => b.to.length - a.to.length).find((item) => location.pathname === item.to || location.pathname.startsWith(`${item.to}/`)) ?? allItems[0];

  async function handleLogout() {
    await logout();
    navigate('/login');
  }

  return (
    <div className="min-h-screen bg-paper">
      <a href="#panel-main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[60] focus:rounded-xl focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-ink-900 focus:shadow-lift">
        Skip to content
      </a>
      <aside
        id="panel-sidebar"
        className={cn(
          'fixed inset-y-0 left-0 z-40 flex w-[268px] flex-col border-r border-white/5 bg-ink-900 text-white transition-transform lg:translate-x-0 print:hidden',
          open ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        <div className="flex h-[72px] items-center justify-between border-b border-white/10 px-5">
          <Link to="/" aria-label="SchoolBridge home">
            <Wordmark light />
          </Link>
          <button className="rounded-xl p-1.5 text-white/60 hover:bg-white/10 lg:hidden" onClick={() => setOpen(false)} aria-label="Close menu">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="px-4 pt-4">
          <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.04] p-3">
            <Avatar name={user?.name ?? 'SchoolBridge'} className="h-9 w-9 bg-brand-600 text-xs" />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-white">{user?.name}</p>
              <p className="mt-0.5 truncate text-[11px] capitalize text-white/40">{user?.role.replace(/_/g, ' ').toLowerCase()}</p>
            </div>
          </div>
        </div>

        <nav className="mt-4 flex-1 overflow-y-auto px-3 pb-4">
          {nav.groups.map((group, gi) => (
            <div key={group.label ?? gi} className={gi > 0 ? 'mt-5' : ''}>
              {group.label && <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-white/30">{group.label}</p>}
              <div className="space-y-0.5">
                {group.items.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={() => setOpen(false)}
                    className={({ isActive }) =>
                      cn(
                        'group flex items-center gap-3 rounded-xl px-3 py-2 text-[13px] font-medium transition',
                        isActive ? 'bg-white/[0.11] text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,0.06)]' : 'text-white/55 hover:bg-white/[0.05] hover:text-white',
                      )
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <item.icon className={cn('h-4 w-4 shrink-0', isActive ? 'text-marigold-300' : 'text-white/35 group-hover:text-white/70')} />
                        <span className="truncate">{item.label}</span>
                      </>
                    )}
                  </NavLink>
                ))}
              </div>
            </div>
          ))}
        </nav>

        <div className="border-t border-white/10 p-3">
          <Link to="/" className="flex items-center gap-3 rounded-xl px-3 py-2 text-[13px] text-white/50 transition hover:bg-white/[0.05] hover:text-white">
            <GraduationCap className="h-4 w-4" /> Public website
          </Link>
        </div>
      </aside>

      {open && <div className="fixed inset-0 z-30 bg-ink-900/50 backdrop-blur-sm lg:hidden" onClick={() => setOpen(false)} />}

      <div className="lg:pl-[268px] print:pl-0">
        <header className="sticky top-0 z-20 flex h-[72px] print:hidden items-center justify-between border-b border-ink-100 bg-white/90 px-4 backdrop-blur-xl sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button className="rounded-xl border border-ink-100 p-2 text-ink-500 hover:bg-ink-50 lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu" aria-expanded={open} aria-controls="panel-sidebar">
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-400">{nav.title}</p>
              <p className="truncate text-sm font-semibold text-ink-900">{current?.label ?? 'Overview'}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <NotificationBell />
            <Link to={authLanding(user?.role ?? 'SCHOOL_ADMIN')} className="hidden rounded-xl border border-ink-100 px-3 py-2 text-xs font-semibold text-ink-600 transition hover:border-ink-200 hover:text-ink-900 md:block">
              {user?.email}
            </Link>
            <button onClick={handleLogout} className="inline-flex items-center gap-1.5 rounded-xl border border-ink-100 px-3 py-2 text-xs font-semibold text-ink-600 transition hover:border-clay-200 hover:bg-clay-50 hover:text-clay-700" aria-label="Log out">
              <LogOut className="h-3.5 w-3.5" /> <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </header>

        <main id="panel-main" className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8 print:max-w-none print:px-0 print:py-0">
          <Outlet />
        </main>
      </div>
    </div>
  );
}


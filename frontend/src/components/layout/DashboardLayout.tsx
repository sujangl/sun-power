import React from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Box,
  Calculator,
  CalendarClock,
  LayoutDashboard,
  LogOut,
  PlugZap,
  ShieldCheck,
  Siren,
  Store,
  SunMedium,
  Zap,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import type { UserRole } from '../../types';
import { Badge, Button } from '../ui/Primitives';

interface NavItem {
  to: string;
  label: string;
  icon: React.ReactNode;
  roles?: UserRole[];
}

const ROLE_DASHBOARDS: NavItem[] = [
  {
    to: '/dashboard',
    label: 'Customer Hub',
    icon: <LayoutDashboard className="h-4 w-4" />,
  },
  {
    to: '/dashboard/ev-host',
    label: 'EV Host Earnings',
    icon: <PlugZap className="h-4 w-4" />,
    roles: ['ev_host'],
  },
  {
    to: '/dashboard/expert',
    label: 'Expert Console',
    icon: <CalendarClock className="h-4 w-4" />,
    roles: ['expert'],
  },
  {
    to: '/dashboard/vendor',
    label: 'Vendor Console',
    icon: <Store className="h-4 w-4" />,
    roles: ['vendor'],
  },
  {
    to: '/dashboard/rescue-agent',
    label: 'Rescue Technician',
    icon: <Siren className="h-4 w-4" />,
    roles: ['rescue_agent'],
  },
  {
    to: '/dashboard/admin',
    label: 'Admin Governance',
    icon: <ShieldCheck className="h-4 w-4" />,
    roles: ['admin'],
  },
];

const QUICK_TOOLS: NavItem[] = [
  { to: '/3d-design', label: '3D Rooftop Designer', icon: <Box className="h-4 w-4" /> },
  { to: '/calculator', label: 'Solar ROI Calculator', icon: <Calculator className="h-4 w-4" /> },
  { to: '/experts', label: 'Book Solar Expert', icon: <CalendarClock className="h-4 w-4" /> },
  { to: '/ev-charging', label: 'Find EV Chargers', icon: <Zap className="h-4 w-4" /> },
  { to: '/ev-rescue', label: 'EV Rescue', icon: <Siren className="h-4 w-4" /> },
];

export const DashboardLayout: React.FC<{
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}> = ({ title, subtitle, children }) => {
  const { user, hasRole, logout, activateRole } = useAuth();
  const navigate = useNavigate();

  const visibleDashboards = ROLE_DASHBOARDS.filter(
    (item) => !item.roles || item.roles.some((r) => hasRole(r)),
  );

  return (
    <div className="min-h-screen bg-canvas">
      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-6 sm:px-6 lg:flex-row">
        <aside className="w-full shrink-0 lg:w-64">
          <div className="rounded-2xl border border-forest-900/10 bg-white p-5 shadow-card">
            <Link to="/" className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-forest-900 text-solar-400">
                <SunMedium className="h-5 w-5" />
              </div>
              <span className="font-display text-lg font-extrabold text-forest-950">
                SolarConnect
              </span>
            </Link>

            {user && (
              <div className="mt-5 rounded-xl bg-forest-50/70 p-3.5">
                <p className="text-sm font-bold text-forest-950">{user.full_name}</p>
                <p className="truncate text-xs text-slate-600">{user.email}</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {user.roles.map((r) => (
                    <Badge key={r} tone="solar">
                      {r.replace('_', ' ')}
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-5">
              <p className="px-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Dashboards
              </p>
              <nav className="mt-2 space-y-1">
                {visibleDashboards.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === '/dashboard'}
                    className={({ isActive }) =>
                      `flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition-colors ${
                        isActive
                          ? 'bg-forest-900 text-white'
                          : 'text-slate-700 hover:bg-forest-50 hover:text-forest-950'
                      }`
                    }
                  >
                    {item.icon}
                    {item.label}
                  </NavLink>
                ))}
              </nav>
            </div>

            <div className="mt-5 border-t border-slate-100 pt-4">
              <p className="px-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Platform Tools
              </p>
              <nav className="mt-2 space-y-1">
                {QUICK_TOOLS.map((item) => (
                  <Link
                    key={item.to}
                    to={item.to}
                    className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-slate-600 hover:bg-forest-50 hover:text-forest-950"
                  >
                    {item.icon}
                    {item.label}
                  </Link>
                ))}
              </nav>
            </div>

            {user && !hasRole('ev_host') && (
              <div className="mt-5 rounded-xl border border-solar-500/30 bg-solar-100/60 p-3">
                <p className="text-xs font-semibold text-forest-950">Have a home EV charger?</p>
                <p className="mt-1 text-[11px] text-slate-600">
                  Enable EV Host mode to list your charger and earn per kWh.
                </p>
                <Button
                  size="sm"
                  variant="secondary"
                  className="mt-2.5 w-full"
                  onClick={async () => {
                    await activateRole('ev_host');
                    navigate('/dashboard/ev-host');
                  }}
                >
                  Become an EV Host
                </Button>
              </div>
            )}

            <div className="mt-5 border-t border-slate-100 pt-4">
              <Button
                variant="ghost"
                size="sm"
                className="w-full justify-start text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                onClick={async () => {
                  await logout();
                  navigate('/');
                }}
              >
                <LogOut className="h-4 w-4" /> Sign out
              </Button>
            </div>
          </div>
        </aside>

        <main className="min-w-0 flex-1">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="font-display text-2xl font-extrabold text-forest-950 sm:text-3xl">
                {title}
              </h1>
              {subtitle && <p className="mt-1 text-sm text-slate-600">{subtitle}</p>}
            </div>
          </div>
          {children}
        </main>
      </div>
    </div>
  );
};

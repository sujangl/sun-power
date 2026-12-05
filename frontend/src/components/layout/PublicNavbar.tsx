import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Menu, SunMedium, X } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { Button } from '../ui/Primitives';

const NAV_LINKS = [
  { to: '/3d-design', label: '3D Rooftop Studio' },
  { to: '/calculator', label: 'Solar ROI' },
  { to: '/experts', label: 'Solar Experts' },
  { to: '/ev-charging', label: 'EV Marketplace' },
  { to: '/ev-rescue', label: 'EV Rescue' },
  { to: '/vendors', label: 'Vendors' },
];

export const PublicNavbar: React.FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const dashboardHome =
    user?.primary_role === 'ev_host'
      ? '/dashboard/ev-host'
      : user?.primary_role === 'expert'
        ? '/dashboard/expert'
        : user?.primary_role === 'vendor'
          ? '/dashboard/vendor'
          : user?.primary_role === 'rescue_agent'
            ? '/dashboard/rescue-agent'
            : user?.primary_role === 'admin'
              ? '/dashboard/admin'
              : '/dashboard';

  return (
    <header className="glass-surface sticky top-0 z-40 border-b border-forest-900/10">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
        <Link to="/" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-forest-900 text-solar-400 shadow-sm">
            <SunMedium className="h-5 w-5" />
          </div>
          <div>
            <span className="font-display text-lg font-extrabold tracking-tight text-forest-950">
              SolarConnect
            </span>
            <span className="hidden text-[11px] font-semibold uppercase tracking-wider text-forest-700 sm:block">
              Clean Energy &amp; EV Grid
            </span>
          </div>
        </Link>

        <nav className="hidden items-center gap-1 lg:flex">
          {NAV_LINKS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-forest-50 font-semibold text-forest-950'
                    : 'text-slate-600 hover:bg-forest-50/70 hover:text-forest-900'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="hidden items-center gap-2.5 lg:flex">
          {user ? (
            <>
              <Button variant="outline" size="sm" onClick={() => navigate(dashboardHome)}>
                Dashboard
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={async () => {
                  await logout();
                  navigate('/');
                }}
              >
                Sign out
              </Button>
            </>
          ) : (
            <>
              <Button variant="ghost" size="sm" onClick={() => navigate('/auth')}>
                Sign in
              </Button>
              <Button size="sm" onClick={() => navigate('/auth?mode=register')}>
                Get Started
              </Button>
            </>
          )}
        </div>

        <button
          type="button"
          className="rounded-lg p-2 text-forest-900 lg:hidden"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label="Toggle navigation menu"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="border-t border-forest-900/10 bg-white px-4 py-4 lg:hidden">
          <div className="flex flex-col gap-2">
            {NAV_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-forest-50"
              >
                {item.label}
              </NavLink>
            ))}
            <div className="mt-2 flex gap-2 border-t border-slate-100 pt-3">
              {user ? (
                <Button
                  className="w-full"
                  onClick={() => {
                    setMobileOpen(false);
                    navigate(dashboardHome);
                  }}
                >
                  Open Dashboard
                </Button>
              ) : (
                <Button
                  className="w-full"
                  onClick={() => {
                    setMobileOpen(false);
                    navigate('/auth');
                  }}
                >
                  Sign in / Register
                </Button>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
};

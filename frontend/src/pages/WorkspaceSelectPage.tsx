import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, SunMedium } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { ROLE_WORKSPACE_CONFIGS } from '../config/dashboardNav';
import { PublicNavbar } from '../components/layout/PublicNavbar';
import { DashboardIcon } from '../components/layout/DashboardIcon';
import { Badge, Button, Card } from '../components/ui/Primitives';
import type { UserRole } from '../types';

export const WorkspaceSelectPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  if (!user) return null;

  const lastRole = localStorage.getItem(`solarconnect_last_role_${user.id}`) as UserRole | null;

  return (
    <div className="min-h-screen bg-canvas">
      <PublicNavbar />
      <main className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Badge tone="solar">
              <SunMedium className="h-3.5 w-3.5" /> Multi-Role Workspace Selector
            </Badge>
            <h1 className="mt-3 font-display text-3xl font-extrabold text-forest-950">
              Select Your Workspace, {user.full_name}
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Your account holds {user.roles.length} authorized roles. Choose a dashboard to open.
            </p>
          </div>
          {lastRole && user.roles.includes(lastRole) && (
            <Button
              variant="secondary"
              onClick={() => navigate(ROLE_WORKSPACE_CONFIGS[lastRole].basePath)}
            >
              Resume {ROLE_WORKSPACE_CONFIGS[lastRole].shortTitle} <ArrowRight className="h-4 w-4" />
            </Button>
          )}
        </div>

        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {user.roles.map((r) => {
            const cfg = ROLE_WORKSPACE_CONFIGS[r];
            if (!cfg) return null;
            return (
              <Card key={r} className="flex flex-col justify-between p-6 transition hover:border-forest-700/40">
                <div>
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-forest-900 text-solar-300">
                    <DashboardIcon name={cfg.navItems[0]?.iconKey || 'LayoutDashboard'} className="h-5 w-5" />
                  </div>
                  <h2 className="mt-4 font-display text-xl font-bold text-forest-950">
                    {cfg.title}
                  </h2>
                  <p className="mt-1 text-xs text-slate-600">{cfg.description}</p>
                  <p className="mt-3 text-[11px] font-semibold text-forest-800">
                    {cfg.navItems.length} workspace tools &amp; modules
                  </p>
                </div>
                <Button
                  className="mt-5 w-full"
                  onClick={() => {
                    localStorage.setItem(`solarconnect_last_role_${user.id}`, r);
                    navigate(cfg.basePath);
                  }}
                >
                  Open {cfg.shortTitle} <ArrowRight className="h-4 w-4" />
                </Button>
              </Card>
            );
          })}
        </div>
      </main>
    </div>
  );
};

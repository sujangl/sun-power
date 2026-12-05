import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, SunMedium } from 'lucide-react';
import { motion } from 'framer-motion';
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
          {user.roles.map((r, idx) => {
            const cfg = ROLE_WORKSPACE_CONFIGS[r];
            if (!cfg) return null;
            return (
              <motion.div
                key={r}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, delay: Math.min(idx * 0.05, 0.25) }}
              >
                <Card className="flex h-full flex-col justify-between p-6 transition-all duration-200 hover:-translate-y-0.5 hover:border-forest-700/40 hover:shadow-md">
                  <div>
                    <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-forest-900 text-solar-300">
                      <DashboardIcon name={cfg.navItems[0]?.iconKey || 'LayoutDashboard'} className="h-5 w-5" />
                    </div>
                    <h2 className="mt-4 font-display text-xl font-bold text-forest-950">
                      {cfg.title}
                    </h2>
                    <p className="mt-1 text-xs text-slate-600">{cfg.description}</p>
                    <p className="mt-3 text-[11px] font-semibold text-forest-800">
                      <span className="font-mono tabular-metric">{cfg.navItems.length}</span>{' '}
                      workspace tools &amp; modules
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
              </motion.div>
            );
          })}
        </div>
      </main>
    </div>
  );
};

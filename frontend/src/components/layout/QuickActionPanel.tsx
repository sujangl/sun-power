import React from 'react';
import { useNavigate } from 'react-router-dom';
import type { QuickActionDef } from '../../config/dashboardNav';
import { Button } from '../ui/Primitives';
import { DashboardIcon } from './DashboardIcon';

export const QuickActionPanel: React.FC<{
  title?: string;
  actions: QuickActionDef[];
}> = ({ title = 'Quick Actions', actions }) => {
  const navigate = useNavigate();

  if (actions.length === 0) return null;

  return (
    <div className="rounded-2xl border border-forest-900/10 bg-white p-4 shadow-card">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-bold uppercase tracking-wider text-slate-500">{title}</p>
        <div className="flex flex-wrap gap-2">
          {actions.map((act) => (
            <Button
              key={act.label}
              size="sm"
              variant={act.variant || 'outline'}
              onClick={() => navigate(act.to)}
            >
              <DashboardIcon name={act.iconKey} className="h-3.5 w-3.5" />
              {act.label}
            </Button>
          ))}
        </div>
      </div>
    </div>
  );
};

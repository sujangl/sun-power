import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeftRight } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import {
  ROLE_WORKSPACE_CONFIGS,
  resolveDefaultDashboardPath,
} from '../../config/dashboardNav';
import type { UserRole } from '../../types';

export const RoleSwitcher: React.FC<{ activeRole: UserRole }> = ({ activeRole }) => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const roles = user?.roles || [];
  if (!user || roles.length <= 1) return null;

  return (
    <div className="flex items-center gap-1.5 rounded-xl border border-forest-900/15 bg-forest-50 px-2.5 py-1">
      <ArrowLeftRight className="h-3.5 w-3.5 text-forest-800" />
      <select
        aria-label="Switch active workspace role"
        value={activeRole}
        onChange={(e) => {
          const nextRole = e.target.value as UserRole;
          localStorage.setItem(`solarconnect_last_role_${user.id}`, nextRole);
          navigate(resolveDefaultDashboardPath(nextRole));
        }}
        className="bg-transparent text-xs font-bold text-forest-950 focus:outline-none"
      >
        {roles.map((r) => (
          <option key={r} value={r}>
            {ROLE_WORKSPACE_CONFIGS[r]?.shortTitle || r}
          </option>
        ))}
      </select>
    </div>
  );
};

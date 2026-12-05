import React from 'react';
import { Link, NavLink } from 'react-router-dom';
import { ChevronLeft, ChevronRight, LogOut, SunMedium } from 'lucide-react';
import type { WorkspaceConfig } from '../../config/dashboardNav';
import { DashboardIcon } from './DashboardIcon';
import { Button } from '../ui/Primitives';

interface CollapsibleSidebarProps {
  config: WorkspaceConfig;
  collapsed: boolean;
  onToggleCollapse: () => void;
  badges?: Record<string, number>;
  onLogout: () => void;
}

export const CollapsibleSidebar: React.FC<CollapsibleSidebarProps> = ({
  config,
  collapsed,
  onToggleCollapse,
  badges = {},
  onLogout,
}) => {
  return (
    <aside
      aria-label={`${config.title} navigation`}
      className={`hidden shrink-0 flex-col rounded-2xl border border-forest-900/10 bg-white shadow-card transition-all duration-200 lg:flex ${
        collapsed ? 'w-20 p-3' : 'w-64 p-4'
      }`}
    >
      <div className="flex items-center justify-between gap-2 pb-3">
        <Link to="/" className="flex items-center gap-2.5 overflow-hidden">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FFC857] text-[#090B0F] shadow-glow">
            <SunMedium className="h-5 w-5" />
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <span className="block truncate font-display text-base font-extrabold tracking-tight text-forest-950">
                Solar Sathi AI
              </span>
              <span className="block truncate text-[10px] font-semibold uppercase tracking-wider text-[#FFC857]">
                {config.shortTitle}
              </span>
            </div>
          )}
        </Link>
        <button
          type="button"
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          onClick={onToggleCollapse}
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-forest-50 hover:text-forest-900"
        >
          {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </button>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto pr-0.5">
        {config.groups.map((group) => {
          const items = config.navItems.filter((item) => item.group === group);
          if (items.length === 0) return null;
          return (
            <div key={group}>
              {!collapsed && (
                <p className="mb-1.5 px-2.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  {group}
                </p>
              )}
              <nav className="space-y-0.5">
                {items.map((item) => {
                  const badgeCount = item.badgeKey ? badges[item.badgeKey] : 0;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.to === config.basePath}
                      title={collapsed ? item.label : undefined}
                      className={({ isActive }) =>
                        `relative flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-xs font-semibold transition-all ${
                          isActive
                            ? 'border border-[#FFC857]/30 bg-[#FFC857]/12 text-[#FFC857] shadow-sm'
                            : 'text-slate-700 hover:bg-forest-50 hover:text-forest-950'
                        } ${collapsed ? 'justify-center' : ''}`
                      }
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <DashboardIcon name={item.iconKey} className="h-4 w-4 shrink-0" />
                        {!collapsed && <span className="truncate">{item.label}</span>}
                      </span>
                      {!collapsed && badgeCount > 0 && (
                        <span className="rounded-full bg-solar-400 px-1.5 py-0.5 text-[10px] font-bold text-forest-950">
                          {badgeCount}
                        </span>
                      )}
                    </NavLink>
                  );
                })}
              </nav>
            </div>
          );
        })}
      </div>

      <div className="mt-4 border-t border-slate-100 pt-3">
        <Button
          variant="ghost"
          size="sm"
          className={`w-full text-rose-600 hover:bg-rose-50 hover:text-rose-700 ${
            collapsed ? 'justify-center px-0' : 'justify-start'
          }`}
          onClick={onLogout}
          title={collapsed ? 'Sign out' : undefined}
        >
          <LogOut className="h-4 w-4 shrink-0" />
          {!collapsed && <span>Sign out</span>}
        </Button>
      </div>
    </aside>
  );
};

export const Sidebar = CollapsibleSidebar;

import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Menu, Settings, SunMedium } from 'lucide-react';
import type { UserRole } from '../../types';
import { GlobalSearch } from './GlobalSearch';
import { NotificationCenter } from './NotificationCenter';
import { RoleSwitcher } from './RoleSwitcher';
import { HelpAndSupport } from './HelpAndSupport';
import { UserProfileMenu } from './UserProfileMenu';
import { ThemeToggleButton } from '../ui/ThemeToggleButton';

export const TopNavigation: React.FC<{
  activeRole: UserRole;
  settingsRoute: string;
  onOpenMobileMenu: () => void;
}> = ({ activeRole, settingsRoute, onOpenMobileMenu }) => {
  const navigate = useNavigate();

  return (
    <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-forest-900/10 bg-white/95 px-4 py-2.5 shadow-card backdrop-blur">
      <div className="flex flex-1 items-center gap-3">
        <button
          type="button"
          aria-label="Open mobile navigation menu"
          onClick={onOpenMobileMenu}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-forest-950 hover:bg-forest-50 lg:hidden"
        >
          <Menu className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-2 lg:hidden">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-forest-900 text-solar-400">
            <SunMedium className="h-4 w-4" />
          </div>
          <span className="font-display text-sm font-extrabold text-forest-950">
            SolarSaathi AI
          </span>
        </div>

        <GlobalSearch activeRole={activeRole} />
      </div>

      <div className="flex items-center gap-2">
        <RoleSwitcher activeRole={activeRole} />
        <ThemeToggleButton />
        <NotificationCenter activeRole={activeRole} />
        <button
          type="button"
          aria-label="Workspace settings"
          onClick={() => navigate(settingsRoute)}
          className="hidden h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-forest-50 hover:text-forest-950 sm:flex"
        >
          <Settings className="h-4 w-4" />
        </button>
        <HelpAndSupport activeRole={activeRole} />
        <UserProfileMenu activeRole={activeRole} settingsRoute={settingsRoute} />
      </div>
    </header>
  );
};

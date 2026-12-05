import React, { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useAuth } from '../../contexts/AuthContext';
import type { UserRole } from '../../types';
import { ROLE_WORKSPACE_CONFIGS, resolveRoleFromPath } from '../../config/dashboardNav';
import { CollapsibleSidebar } from './CollapsibleSidebar';
import { TopNavigation } from './TopNavigation';
import { DashboardHeader } from './DashboardHeader';
import { MobileNavigation } from './MobileNavigation';

export const DashboardLayout: React.FC<{
  title: string;
  subtitle?: string;
  role?: UserRole;
  sectionLabel?: string;
  badges?: Record<string, number>;
  children: React.ReactNode;
}> = ({ title, subtitle, role, sectionLabel, badges, children }) => {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const activeRole = role ?? resolveRoleFromPath(location.pathname);
  const config = ROLE_WORKSPACE_CONFIGS[activeRole];
  const matchedNav = config.navItems.find((item) => item.to === location.pathname);
  const resolvedSection = sectionLabel || matchedNav?.label;
  const settingsItem =
    config.navItems.find((i) => i.slug === 'settings' || i.slug === 'platform-settings') ||
    config.navItems[0];

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  return (
    <div className="min-h-screen bg-canvas pb-20 lg:pb-8">
      <div className="mx-auto flex max-w-[1440px] gap-5 px-3 py-4 sm:px-6 lg:py-6">
        <CollapsibleSidebar
          config={config}
          collapsed={collapsed}
          onToggleCollapse={() => setCollapsed((c) => !c)}
          badges={badges}
          onLogout={handleLogout}
        />

        <div className="flex min-w-0 flex-1 flex-col gap-5">
          <TopNavigation
            activeRole={activeRole}
            settingsRoute={settingsItem.to}
            onOpenMobileMenu={() => setMobileOpen(true)}
          />

          <motion.main
            key={location.pathname}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.16 }}
            className="min-w-0 flex-1"
          >
            <DashboardHeader
              config={config}
              title={title}
              subtitle={subtitle}
              sectionLabel={resolvedSection}
            />
            {children}
          </motion.main>
        </div>
      </div>

      <MobileNavigation
        config={config}
        drawerOpen={mobileOpen}
        onOpenDrawer={() => setMobileOpen(true)}
        onCloseDrawer={() => setMobileOpen(false)}
        onLogout={handleLogout}
      />
    </div>
  );
};

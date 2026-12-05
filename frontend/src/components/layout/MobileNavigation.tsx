import React from 'react';
import { Link, NavLink } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { LogOut, Menu, SunMedium, X } from 'lucide-react';
import type { WorkspaceConfig } from '../../config/dashboardNav';
import { DashboardIcon } from './DashboardIcon';
import { Button } from '../ui/Primitives';

export const MobileNavigation: React.FC<{
  config: WorkspaceConfig;
  drawerOpen: boolean;
  onCloseDrawer: () => void;
  onOpenDrawer: () => void;
  onLogout: () => void;
}> = ({ config, drawerOpen, onCloseDrawer, onOpenDrawer, onLogout }) => {
  const bottomItems = config.navItems.slice(0, 4);

  return (
    <>
      <AnimatePresence>
      {drawerOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
        >
          <div
            className="fixed inset-0 bg-black/65 backdrop-blur-sm"
            onClick={onCloseDrawer}
          />
          <motion.div
            initial={{ x: -280 }}
            animate={{ x: 0 }}
            exit={{ x: -280 }}
            transition={{ type: 'spring', stiffness: 360, damping: 34 }}
            className="relative z-10 flex h-full w-72 flex-col bg-white p-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <Link to="/" onClick={onCloseDrawer} className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-forest-900 text-solar-400">
                  <SunMedium className="h-4 w-4" />
                </div>
                <div>
                  <span className="block font-display text-sm font-extrabold text-forest-950">
                    SolarSaathi AI
                  </span>
                  <span className="block text-[10px] font-semibold uppercase text-forest-700">
                    {config.shortTitle}
                  </span>
                </div>
              </Link>
              <button
                type="button"
                aria-label="Close mobile menu"
                onClick={onCloseDrawer}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-3 flex-1 space-y-4 overflow-y-auto">
              {config.groups.map((group) => {
                const items = config.navItems.filter((item) => item.group === group);
                return (
                  <div key={group}>
                    <p className="mb-1 px-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      {group}
                    </p>
                    <nav className="space-y-0.5">
                      {items.map((item) => (
                        <NavLink
                          key={item.to}
                          to={item.to}
                          end={item.to === config.basePath}
                          onClick={onCloseDrawer}
                          className={({ isActive }) =>
                            `flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold ${
                              isActive
                                ? 'bg-forest-900 text-white'
                                : 'text-slate-700 hover:bg-forest-50'
                            }`
                          }
                        >
                          <DashboardIcon name={item.iconKey} className="h-4 w-4" />
                          <span>{item.label}</span>
                        </NavLink>
                      ))}
                    </nav>
                  </div>
                );
              })}
            </div>

            <div className="border-t border-slate-100 pt-3">
              <Button
                variant="ghost"
                size="sm"
                className="w-full justify-start text-rose-600"
                onClick={onLogout}
              >
                <LogOut className="h-4 w-4" /> Sign out
              </Button>
            </div>
          </motion.div>
        </motion.div>
      )}
      </AnimatePresence>

      {/* Touch-friendly mobile bottom navigation */}
      <nav
        aria-label="Mobile quick navigation"
        className="fixed bottom-0 left-0 right-0 z-30 flex items-center justify-around border-t border-forest-900/10 bg-white/95 px-2 py-1.5 backdrop-blur lg:hidden"
      >
        {bottomItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === config.basePath}
            className={({ isActive }) =>
              `flex flex-col items-center gap-0.5 rounded-lg px-2 py-1 text-[10px] font-semibold ${
                isActive ? 'text-forest-950' : 'text-slate-500'
              }`
            }
          >
            <DashboardIcon name={item.iconKey} className="h-4 w-4" />
            <span className="max-w-[60px] truncate">{item.label}</span>
          </NavLink>
        ))}
        <button
          type="button"
          onClick={onOpenDrawer}
          className="flex flex-col items-center gap-0.5 rounded-lg px-2 py-1 text-[10px] font-semibold text-slate-600"
        >
          <Menu className="h-4 w-4" />
          <span>Menu</span>
        </button>
      </nav>
    </>
  );
};

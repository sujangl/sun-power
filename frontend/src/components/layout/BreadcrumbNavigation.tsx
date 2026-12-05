import React from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, Home } from 'lucide-react';
import type { WorkspaceConfig } from '../../config/dashboardNav';

export const BreadcrumbNavigation: React.FC<{
  config: WorkspaceConfig;
  currentLabel?: string;
}> = ({ config, currentLabel }) => (
  <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
    <Link to="/" className="inline-flex items-center gap-1 hover:text-forest-900">
      <Home className="h-3.5 w-3.5" /> SolarSaathi AI
    </Link>
    <ChevronRight className="h-3.5 w-3.5" />
    <Link to={config.basePath} className="font-medium hover:text-forest-900">
      {config.title}
    </Link>
    {currentLabel && currentLabel !== 'Overview' && currentLabel !== 'Business Overview' && currentLabel !== 'Admin Overview' && (
      <>
        <ChevronRight className="h-3.5 w-3.5" />
        <span className="font-semibold text-forest-950">{currentLabel}</span>
      </>
    )}
  </nav>
);

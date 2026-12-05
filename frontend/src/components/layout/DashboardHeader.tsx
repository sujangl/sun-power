import React from 'react';
import type { WorkspaceConfig } from '../../config/dashboardNav';
import { BreadcrumbNavigation } from './BreadcrumbNavigation';
import { Badge } from '../ui/Primitives';

export const DashboardHeader: React.FC<{
  config: WorkspaceConfig;
  title: string;
  subtitle?: string;
  sectionLabel?: string;
}> = ({ config, title, subtitle, sectionLabel }) => (
  <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
    <div>
      <BreadcrumbNavigation config={config} currentLabel={sectionLabel} />
      <h1 className="mt-1.5 font-display text-2xl font-extrabold text-forest-950 sm:text-3xl">
        {title}
      </h1>
      {subtitle && <p className="mt-1 text-sm text-slate-600">{subtitle}</p>}
    </div>
    <Badge tone="forest">{config.title}</Badge>
  </div>
);

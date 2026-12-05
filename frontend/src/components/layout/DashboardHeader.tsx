import React from 'react';
import type { WorkspaceConfig } from '../../config/dashboardNav';
import type { UserRole } from '../../types';
import { BreadcrumbNavigation } from './BreadcrumbNavigation';
import { Badge } from '../ui/Primitives';

const ROLE_ACCENT_STYLES: Record<
  UserRole,
  { strip: string; tone: 'forest' | 'solar' | 'amber' | 'slate' | 'rose' }
> = {
  customer: {
    strip: 'border-l-4 border-l-[#FFC857]',
    tone: 'solar',
  },
  vendor: {
    strip: 'border-l-4 border-l-[#FFC857]',
    tone: 'amber',
  },
  expert: {
    strip: 'border-l-4 border-l-[#F5F5F5]',
    tone: 'forest',
  },
  ev_host: {
    strip: 'border-l-4 border-l-[#FFC857]',
    tone: 'solar',
  },
  ev_owner: {
    strip: 'border-l-4 border-l-[#FFC857]',
    tone: 'forest',
  },
  rescue_agent: {
    strip: 'border-l-4 border-l-[#E63946]',
    tone: 'rose',
  },
  admin: {
    strip: 'border-l-4 border-l-[#E63946]',
    tone: 'rose',
  },
};

export const DashboardHeader: React.FC<{
  config: WorkspaceConfig;
  title: string;
  subtitle?: string;
  sectionLabel?: string;
}> = ({ config, title, subtitle, sectionLabel }) => {
  const accent = ROLE_ACCENT_STYLES[config.role] || ROLE_ACCENT_STYLES.customer;

  return (
    <div
      className={`mb-5 flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-forest-900/10 bg-white px-5 py-4 shadow-card ${accent.strip}`}
    >
      <div>
        <BreadcrumbNavigation config={config} currentLabel={sectionLabel} />
        <h1 className="mt-1.5 font-display text-2xl font-extrabold tracking-tight text-forest-950 sm:text-3xl">
          {title}
        </h1>
        {subtitle && <p className="mt-1 text-sm text-slate-600">{subtitle}</p>}
      </div>
      <Badge tone={accent.tone}>{config.title}</Badge>
    </div>
  );
};

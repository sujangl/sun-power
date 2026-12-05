import React from 'react';
import { AlertCircle, Inbox, RefreshCw } from 'lucide-react';
import { Button, Card } from './Primitives';

export const DashboardSkeleton: React.FC = () => (
  <div className="space-y-6" aria-label="Loading workspace data">
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {[1, 2, 3, 4].map((i) => (
        <div
          key={i}
          className="h-28 rounded-2xl border border-forest-900/10 bg-white p-5 shadow-card"
        >
          <div className="skeleton-shimmer h-3 w-24 rounded" />
          <div className="skeleton-shimmer mt-4 h-7 w-32 rounded" />
          <div className="skeleton-shimmer mt-2.5 h-2.5 w-20 rounded" />
        </div>
      ))}
    </div>
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="skeleton-shimmer h-64 rounded-2xl border border-forest-900/10 bg-white p-6" />
      <div className="skeleton-shimmer h-64 rounded-2xl border border-forest-900/10 bg-white p-6" />
    </div>
  </div>
);

export const DashboardEmptyState: React.FC<{
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}> = ({ title, description, actionLabel, onAction }) => (
  <Card className="flex flex-col items-center justify-center border-dashed py-10 text-center">
    <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#FFC857]/25 bg-solar-100 text-[#FFC857]">
      <Inbox className="h-5 w-5" />
    </div>
    <h3 className="mt-3 font-display text-base font-bold text-forest-950">{title}</h3>
    <p className="mt-1 max-w-md text-xs text-slate-500">{description}</p>
    {actionLabel && onAction && (
      <Button size="sm" variant="secondary" className="mt-4" onClick={onAction}>
        {actionLabel}
      </Button>
    )}
  </Card>
);

export const DashboardErrorState: React.FC<{
  message: string;
  onRetry?: () => void;
}> = ({ message, onRetry }) => (
  <Card className="border-rose-200 bg-rose-50/50 p-6">
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div className="flex items-start gap-3">
        <AlertCircle className="mt-0.5 h-5 w-5 text-[#E63946]" />
        <div>
          <h3 className="font-display text-sm font-bold text-rose-900">
            Unable to load live workspace data
          </h3>
          <p className="mt-0.5 text-xs text-rose-700">{message}</p>
        </div>
      </div>
      {onRetry && (
        <Button size="sm" variant="outline" onClick={onRetry}>
          <RefreshCw className="h-3.5 w-3.5" /> Retry
        </Button>
      )}
    </div>
  </Card>
);

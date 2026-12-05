import React from 'react';
import { AnimatedNumber } from '../dashboard/AnimatedNumber';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  className = '',
  children,
  ...rest
}) => {
  const base =
    'inline-flex items-center justify-center gap-2 rounded-xl font-semibold tracking-tight transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-solar-400/40 active:scale-[0.985] disabled:cursor-not-allowed disabled:opacity-50';

  const variants: Record<NonNullable<ButtonProps['variant']>, string> = {
    primary: 'bg-forest-900 text-white hover:bg-forest-800 shadow-sm',
    secondary: 'bg-solar-400 text-forest-950 hover:bg-solar-300 shadow-glow',
    outline: 'border border-forest-900/20 bg-white text-forest-900 hover:bg-forest-50',
    ghost: 'text-forest-900 hover:bg-forest-50',
    danger: 'bg-rose-600 text-white hover:bg-rose-700',
  };

  const sizes: Record<NonNullable<ButtonProps['size']>, string> = {
    sm: 'h-8 px-3 text-xs',
    md: 'h-10 px-4 text-sm',
    lg: 'h-11 px-6 text-sm sm:text-base',
  };

  return (
    <button className={`${base} ${variants[variant]} ${sizes[size]} ${className}`} {...rest}>
      {children}
    </button>
  );
};

export const Card: React.FC<{ children: React.ReactNode; className?: string }> = ({
  children,
  className = '',
}) => (
  <div
    className={`rounded-2xl border border-forest-900/10 bg-white p-6 shadow-card transition-all duration-200 ${className}`}
  >
    {children}
  </div>
);

export const Badge: React.FC<{
  children: React.ReactNode;
  tone?: 'forest' | 'solar' | 'amber' | 'slate' | 'rose';
}> = ({ children, tone = 'forest' }) => {
  const tones = {
    forest: 'bg-forest-50 text-forest-900 border-forest-900/15',
    solar: 'bg-solar-100 text-forest-950 border-solar-500/30',
    amber: 'bg-amber-50 text-amber-800 border-amber-300/60',
    slate: 'bg-slate-100 text-slate-700 border-slate-200',
    rose: 'bg-rose-50 text-rose-700 border-rose-200',
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold leading-5 ${tones[tone]}`}
    >
      {children}
    </span>
  );
};

export const Input: React.FC<React.InputHTMLAttributes<HTMLInputElement>> = ({
  className = '',
  ...rest
}) => (
  <input
    className={`h-10 w-full rounded-xl border border-slate-200 px-3.5 text-sm transition focus:outline-none ${className}`}
    {...rest}
  />
);

export const Select: React.FC<React.SelectHTMLAttributes<HTMLSelectElement>> = ({
  className = '',
  children,
  ...rest
}) => (
  <select
    className={`h-10 w-full rounded-xl border border-slate-200 px-3.5 text-sm transition focus:outline-none ${className}`}
    {...rest}
  >
    {children}
  </select>
);

export const StatCard: React.FC<{
  label: string;
  value: string;
  numericValue?: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  hint?: string;
  trend?: string;
  iconTone?: 'gold' | 'red' | 'neutral';
  icon?: React.ReactNode;
}> = ({
  label,
  value,
  numericValue,
  decimals = 0,
  prefix = '',
  suffix = '',
  hint,
  trend,
  iconTone = 'gold',
  icon,
}) => {
  const iconColors =
    iconTone === 'red'
      ? 'bg-rose-50 text-[#E63946] border border-[#E63946]/25'
      : iconTone === 'neutral'
        ? 'bg-slate-100 text-slate-700 border border-white/10'
        : 'bg-solar-100 text-[#FFC857] border border-[#FFC857]/25';

  return (
    <Card className="group p-5 hover:-translate-y-0.5 hover:border-[#FFC857]/30">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            {label}
          </p>
          <p className="tabular-metric mt-2 font-display text-2xl font-bold tracking-tight text-forest-950">
            {numericValue !== undefined ? (
              <AnimatedNumber
                value={numericValue}
                decimals={decimals}
                prefix={prefix}
                suffix={suffix}
              />
            ) : (
              value
            )}
          </p>
          <div className="mt-1.5 flex flex-wrap items-center gap-2">
            {trend && (
              <span className="rounded-md bg-[#FFC857]/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#FFC857]">
                {trend}
              </span>
            )}
            {hint && <p className="truncate text-xs text-slate-500">{hint}</p>}
          </div>
        </div>
        {icon && (
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-105 ${iconColors}`}
          >
            {icon}
          </div>
        )}
      </div>
    </Card>
  );
};

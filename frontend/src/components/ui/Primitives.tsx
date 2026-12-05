import React from 'react';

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
    'inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-forest-700/30 disabled:cursor-not-allowed disabled:opacity-50';

  const variants: Record<NonNullable<ButtonProps['variant']>, string> = {
    primary: 'bg-forest-900 text-white hover:bg-forest-800 shadow-sm',
    secondary: 'bg-solar-400 text-forest-950 hover:bg-solar-300 shadow-glow',
    outline: 'border border-forest-900/20 bg-white text-forest-900 hover:bg-forest-50',
    ghost: 'text-forest-900 hover:bg-forest-50',
    danger: 'bg-rose-600 text-white hover:bg-rose-700',
  };

  const sizes: Record<NonNullable<ButtonProps['size']>, string> = {
    sm: 'px-3 py-1.5 text-xs',
    md: 'px-4 py-2.5 text-sm',
    lg: 'px-6 py-3 text-base',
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
    className={`rounded-2xl border border-forest-900/10 bg-white p-6 shadow-card ${className}`}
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
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${tones[tone]}`}
    >
      {children}
    </span>
  );
};

export const StatCard: React.FC<{
  label: string;
  value: string;
  hint?: string;
  icon?: React.ReactNode;
}> = ({ label, value, hint, icon }) => (
  <Card className="p-5">
    <div className="flex items-start justify-between gap-3">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{label}</p>
        <p className="mt-2 font-display text-2xl font-bold text-forest-950">{value}</p>
        {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
      </div>
      {icon && (
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-forest-50 text-forest-900">
          {icon}
        </div>
      )}
    </div>
  </Card>
);

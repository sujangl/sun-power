import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { BarChart3 } from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Badge, Card } from '../ui/Primitives';

type TimeRange = 'daily' | 'weekly' | 'monthly';

export const EnergyAnalyticsSection: React.FC<{
  solarCapacityKw: number;
  monthlySeries: Array<{ month: string; generation_kwh: number; savings_inr: number }>;
}> = ({ solarCapacityKw, monthlySeries }) => {
  const [range, setRange] = useState<TimeRange>('monthly');

  const chartData = useMemo(() => {
    if (range === 'daily') {
      const slots = [
        { label: '06h', factor: 0.08, grid: 0.9, ev: 0 },
        { label: '09h', factor: 0.45, grid: 0.4, ev: 0.5 },
        { label: '12h', factor: 0.88, grid: 0.1, ev: 1.4 },
        { label: '15h', factor: 0.72, grid: 0.2, ev: 1.1 },
        { label: '18h', factor: 0.18, grid: 1.2, ev: 0.4 },
        { label: '21h', factor: 0.0, grid: 1.5, ev: 0.2 },
      ];
      return slots.map((s) => {
        const solarKw = Number((solarCapacityKw * s.factor).toFixed(2));
        const consumedKw = Number((solarKw * 0.65).toFixed(2));
        const exportedKw = Number(Math.max(0, solarKw - consumedKw - s.ev * 0.4).toFixed(2));
        return {
          period: s.label,
          solar_kw: solarKw,
          solar_consumed: consumedKw,
          grid_consumed: s.grid,
          grid_export: exportedKw,
          ev_solar: s.ev,
        };
      });
    }

    if (range === 'weekly') {
      const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
      const factors = [0.95, 1.04, 0.89, 1.08, 1.01, 1.1, 0.96];
      return days.map((d, i) => {
        const dailyKwh = Number((solarCapacityKw * 4.2 * factors[i]).toFixed(1));
        const selfUse = Number((dailyKwh * 0.62).toFixed(1));
        const evShare = Number((dailyKwh * 0.18).toFixed(1));
        return {
          period: d,
          solar_kw: dailyKwh,
          solar_consumed: selfUse,
          grid_consumed: Number((dailyKwh * 0.24).toFixed(1)),
          grid_export: Number(Math.max(0, dailyKwh - selfUse).toFixed(1)),
          ev_solar: evShare,
        };
      });
    }

    return monthlySeries.map((m) => {
      const selfUse = Number((m.generation_kwh * 0.64).toFixed(1));
      const evShare = Number((m.generation_kwh * 0.16).toFixed(1));
      return {
        period: m.month,
        solar_kw: m.generation_kwh,
        solar_consumed: selfUse,
        grid_consumed: Number((m.generation_kwh * 0.28).toFixed(1)),
        grid_export: Number(Math.max(0, m.generation_kwh - selfUse).toFixed(1)),
        ev_solar: evShare,
      };
    });
  }, [range, solarCapacityKw, monthlySeries]);

  const unit = range === 'daily' ? 'kW' : 'kWh';

  return (
    <Card className="p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-[#FFC857]" />
            <h2 className="font-display text-lg font-bold text-forest-950">
              Energy Analytics ({unit})
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            Solar production vs. self-consumption, grid import/export, and EV charging allocation
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="amber">Estimated Telemetry</Badge>
          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1 text-xs">
            {(['daily', 'weekly', 'monthly'] as TimeRange[]).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setRange(tab)}
                className={`relative rounded-lg px-3 py-1 font-semibold capitalize transition ${
                  range === tab
                    ? 'text-[#0B0D11]'
                    : 'text-slate-600 hover:text-forest-950'
                }`}
              >
                {range === tab && (
                  <motion.span
                    layoutId="energy-range-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-lg bg-[#FFC857]"
                  />
                )}
                <span className="relative z-10">{tab}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-5 grid gap-6 lg:grid-cols-2">
        <div>
          <p className="mb-2 text-xs font-semibold text-slate-500">
            Solar Production &amp; Self-Consumption ({unit})
          </p>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="period" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Area
                  type="monotone"
                  dataKey="solar_kw"
                  name={`Solar Generated (${unit})`}
                  stroke="#FFC857"
                  fill="#FFC857"
                  fillOpacity={0.25}
                  strokeWidth={2}
                />
                <Area
                  type="monotone"
                  dataKey="solar_consumed"
                  name={`Self-Consumed (${unit})`}
                  stroke="#F5F5F5"
                  fill="#9299A5"
                  fillOpacity={0.18}
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div>
          <p className="mb-2 text-xs font-semibold text-slate-500">
            Grid Consumption, Grid Export &amp; EV Solar Share ({unit})
          </p>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="period" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Bar dataKey="grid_export" name={`Grid Export (${unit})`} fill="#FFC857" radius={[4, 4, 0, 0]} />
                <Bar dataKey="ev_solar" name={`EV Solar (${unit})`} fill="#F5F5F5" radius={[4, 4, 0, 0]} />
                <Bar dataKey="grid_consumed" name={`Grid Import (${unit})`} fill="#E63946" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </Card>
  );
};

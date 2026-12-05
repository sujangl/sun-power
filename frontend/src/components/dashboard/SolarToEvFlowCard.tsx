import React from 'react';
import { BatteryCharging, Car, Cpu, PlugZap, SunMedium, Zap } from 'lucide-react';
import { Badge, Card } from '../ui/Primitives';

export const SolarToEvFlowCard: React.FC<{
  solarCapacityKw: number;
  evChargedKwh: number;
  evSessionsCount: number;
}> = ({ solarCapacityKw, evChargedKwh, evSessionsCount }) => {
  const solarForEvKw = Number(Math.max(1.4, solarCapacityKw * 0.42).toFixed(1));
  const estChargingCostInr = Math.round(evChargedKwh * 4.5);

  const nodes = [
    {
      label: 'Solar Panels',
      metric: `${solarCapacityKw} kW Array`,
      icon: SunMedium,
      accent: 'text-[#FFC857] border-[#FFC857]/30 bg-[#FFC857]/10',
    },
    {
      label: 'Inverter',
      metric: 'MPPT • 97.4% Eff.',
      icon: Zap,
      accent: 'text-[#FFC857] border-[#FFC857]/30 bg-[#FFC857]/10',
    },
    {
      label: 'Energy Mgmt',
      metric: 'Auto Surplus Split',
      icon: Cpu,
      accent: 'text-slate-600 border-slate-200 bg-slate-50',
    },
    {
      label: 'EV Charger',
      metric: `${solarForEvKw} kW Allocated`,
      icon: PlugZap,
      accent: 'text-[#FFC857] border-[#FFC857]/30 bg-[#FFC857]/10',
    },
    {
      label: 'Electric Vehicle',
      metric: evSessionsCount > 0 ? `${evSessionsCount} Session(s)` : 'Standby Ready',
      icon: Car,
      accent: 'text-[#E63946] border-[#E63946]/30 bg-[#E63946]/10',
    },
  ];

  return (
    <Card className="p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold text-forest-950">
            Solar-to-EV Energy Flow Ecosystem
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Solar Panels → Inverter → Energy Management → EV Charger → Electric Vehicle
          </p>
        </div>
        <Badge tone="amber">Simulated Routing (No Hardware Linked)</Badge>
      </div>

      {/* Connected Node Flow */}
      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {nodes.map((node, idx) => {
          const IconComp = node.icon;
          return (
            <div key={node.label} className="relative flex items-center gap-2">
              <div className="flex-1 rounded-2xl border border-slate-200 bg-slate-50 p-3.5 transition hover:border-[#FFC857]/40">
                <div className="flex items-center justify-between">
                  <span
                    className={`flex h-9 w-9 items-center justify-center rounded-xl border ${node.accent}`}
                  >
                    <IconComp className="h-4 w-4" />
                  </span>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    0{idx + 1}
                  </span>
                </div>
                <p className="mt-2.5 text-xs font-bold text-forest-950">{node.label}</p>
                <p className="mt-0.5 text-[11px] text-slate-500">{node.metric}</p>
              </div>
              {idx < nodes.length - 1 && (
                <div
                  aria-hidden="true"
                  className="hidden h-1 w-4 shrink-0 overflow-hidden rounded-full bg-slate-200 lg:block"
                >
                  <div className="animate-energy-flow h-full w-2 rounded-full bg-[#FFC857]" />
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5 text-xs">
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
          <p className="text-slate-500">Solar Available for EV</p>
          <p className="mt-1 font-display text-sm font-bold text-[#FFC857]">{solarForEvKw} kW est.</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
          <p className="text-slate-500">EV Charging Status</p>
          <p className="mt-1 font-display text-sm font-bold text-forest-950">
            {evSessionsCount > 0 ? 'Scheduled / Active' : 'Standby (Ready)'}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
          <p className="text-slate-500">Est. EV Energy / Cost</p>
          <p className="mt-1 font-display text-sm font-bold text-forest-950">
            {evChargedKwh} kWh • ₹{estChargingCostInr}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
          <p className="text-slate-500">Grid Backup Status</p>
          <p className="mt-1 font-display text-sm font-bold text-[#E63946]">
            Synchronized Standby
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
          <p className="flex items-center gap-1 text-slate-500">
            <BatteryCharging className="h-3.5 w-3.5 text-[#FFC857]" /> Battery Storage
          </p>
          <p className="mt-1 font-display text-sm font-bold text-forest-950">
            Hybrid Ready (Optional)
          </p>
        </div>
      </div>
    </Card>
  );
};

import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Box, Leaf, ScanSearch, SunMedium, Wallet } from 'lucide-react';
import { Badge, Button, Card } from '../ui/Primitives';

export const RooftopAndSavingsSection: React.FC<{
  property?: {
    name: string;
    property_type: string;
    city: string;
    usable_area_sqft: number;
    suitability_score: number;
  };
  solarCapacityKw: number;
  monthlyKwh: number;
  monthlySavingsInr: number;
}> = ({ property, solarCapacityKw, monthlyKwh, monthlySavingsInr }) => {
  const navigate = useNavigate();

  const areaSqFt = property?.usable_area_sqft ?? Math.round(solarCapacityKw * 95);
  const estPanels = Math.max(2, Math.round((solarCapacityKw * 1000) / 540));
  const grossCost = Math.round(solarCapacityKw * 53500);
  const subsidy =
    solarCapacityKw <= 2
      ? Math.round(solarCapacityKw * 30000)
      : solarCapacityKw <= 3
        ? Math.round(60000 + (solarCapacityKw - 2) * 18000)
        : 78000;
  const netInvestment = Math.max(0, grossCost - subsidy);
  const annualSavings = Math.round(monthlySavingsInr * 12);
  const paybackYears = annualSavings > 0 ? Number((netInvestment / annualSavings).toFixed(1)) : 4.2;
  const roi25YrPct =
    netInvestment > 0 ? Math.round(((annualSavings * 25 - netInvestment) / netInvestment) * 100) : 380;
  const annualCo2Kg = Math.round(monthlyKwh * 12 * 0.82);

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {/* Section E: Rooftop Solar Section */}
      <Card className="flex flex-col justify-between p-6">
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <SunMedium className="h-5 w-5 text-[#FFC857]" />
              <h2 className="font-display text-lg font-bold text-forest-950">
                Rooftop Solar Assessment &amp; 3D Readiness
              </h2>
            </div>
            <Badge tone="solar">
              {property ? `${property.suitability_score}/100 Score` : '3D Ready'}
            </Badge>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {property
              ? `${property.name} (${property.property_type} • ${property.city})`
              : 'Default roof geometry scaled from your latest calculation / 3D design'}
          </p>

          <div className="mt-4 grid grid-cols-2 gap-3 text-xs sm:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <p className="text-slate-500">Usable Roof Area</p>
              <p className="mt-1 font-display text-sm font-bold text-forest-950">
                {Math.round(areaSqFt)} sq.ft
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <p className="text-slate-500">Est. Panels (540Wp)</p>
              <p className="mt-1 font-display text-sm font-bold text-[#FFC857]">{estPanels} Panels</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <p className="text-slate-500">Recommended Size</p>
              <p className="mt-1 font-display text-sm font-bold text-forest-950">
                {solarCapacityKw} kW
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <p className="text-slate-500">Expected Generation</p>
              <p className="mt-1 font-display text-sm font-bold text-forest-950">
                {monthlyKwh} kWh/mo
              </p>
            </div>
            <div className="col-span-2 rounded-xl border border-slate-200 bg-slate-50 p-3 sm:col-span-2">
              <p className="text-slate-500">Estimated Turnkey Installation Cost</p>
              <p className="mt-1 font-display text-sm font-bold text-forest-950">
                ₹{grossCost.toLocaleString('en-IN')}{' '}
                <span className="text-xs font-normal text-slate-500">
                  (Net ₹{netInvestment.toLocaleString('en-IN')} after ₹{subsidy.toLocaleString('en-IN')} subsidy)
                </span>
              </p>
            </div>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap gap-2.5">
          <Button size="sm" variant="secondary" onClick={() => navigate('/3d-design')}>
            <Box className="h-3.5 w-3.5" /> Open 3D Solar Visualization
          </Button>
          <Button size="sm" variant="outline" onClick={() => navigate('/rooftop-analysis')}>
            <ScanSearch className="h-3.5 w-3.5" /> Rooftop Solar Analysis
          </Button>
        </div>
      </Card>

      {/* Section G: Savings & Sustainability */}
      <Card className="flex flex-col justify-between p-6">
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Wallet className="h-5 w-5 text-[#FFC857]" />
              <h2 className="font-display text-lg font-bold text-forest-950">
                Savings &amp; Sustainability Impact
              </h2>
            </div>
            <Badge tone="forest">25-Yr Lifecycle Model</Badge>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Preserves existing MNRE PM Surya Ghar subsidy slabs &amp; tariff offset calculation logic
          </p>

          <div className="mt-4 grid grid-cols-2 gap-3 text-xs sm:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <p className="text-slate-500">Monthly Bill Savings</p>
              <p className="mt-1 font-display text-sm font-bold text-[#FFC857]">
                ₹{monthlySavingsInr.toLocaleString('en-IN')}/mo
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <p className="text-slate-500">Net Solar Investment</p>
              <p className="mt-1 font-display text-sm font-bold text-forest-950">
                ₹{netInvestment.toLocaleString('en-IN')}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <p className="text-slate-500">Payback Period</p>
              <p className="mt-1 font-display text-sm font-bold text-forest-950">
                {paybackYears} yrs
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <p className="text-slate-500">25-Year ROI</p>
              <p className="mt-1 font-display text-sm font-bold text-[#FFC857]">{roi25YrPct}%</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <p className="flex items-center gap-1 text-slate-500">
                <Leaf className="h-3.5 w-3.5 text-[#FFC857]" /> CO₂ Avoided
              </p>
              <p className="mt-1 font-display text-sm font-bold text-forest-950">
                {annualCo2Kg.toLocaleString('en-IN')} kg/yr
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <p className="text-slate-500">Renewable Share</p>
              <p className="mt-1 font-display text-sm font-bold text-forest-950">84% Est.</p>
            </div>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap gap-2.5">
          <Button size="sm" onClick={() => navigate('/calculator')}>
            Open 25-Year ROI &amp; Savings Report
          </Button>
          <Button size="sm" variant="outline" onClick={() => navigate('/schemes')}>
            Check Government Schemes
          </Button>
        </div>
      </Card>
    </div>
  );
};

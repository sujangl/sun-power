import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowRight,
  Calculator,
  Clock,
  FileText,
  History,
  IndianRupee,
  Leaf,
  SunMedium,
  Zap,
} from 'lucide-react';
import { PublicNavbar } from '../components/layout/PublicNavbar';
import { Footer } from '../components/layout/Footer';
import { Badge, Button, Card, StatCard } from '../components/ui/Primitives';
import { useAuth } from '../contexts/AuthContext';
import { DEFAULT_PROFILES, solarApi } from '../services/solarApi';
import type {
  SolarCalculationHistoryItem,
  SolarCalculationInput,
  SolarCalculationResult,
  SolarStateProfile,
  UsageBillResult,
} from '../types/solar';
import { computeLocalBillFallback, computeLocalSolarFallback } from '../utils/solarFallback';

const formatINR = (val: number) => `₹${Math.round(val).toLocaleString('en-IN')}`;

export const SolarCalculatorPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [profiles, setProfiles] = useState<SolarStateProfile[]>(DEFAULT_PROFILES);
  const [form, setForm] = useState<SolarCalculationInput>({
    state: 'Karnataka',
    discom: 'BESCOM',
    property_type: 'residential',
    system_type: 'on_grid',
    monthly_bill_inr: Number(searchParams.get('bill')) || 4500,
    roof_area_sqft: Number(searchParams.get('area')) || 650,
    shading_level: 'none',
    panel_wattage_wp: 540,
    self_consumption_ratio: 0.65,
    save: true,
  });

  const [result, setResult] = useState<SolarCalculationResult>(() =>
    computeLocalSolarFallback(form),
  );
  const [isOfflineEstimate, setIsOfflineEstimate] = useState(false);
  const [calculating, setCalculating] = useState(false);
  const [chartTab, setChartTab] = useState<'cashflow' | 'generation'>('cashflow');
  const [history, setHistory] = useState<SolarCalculationHistoryItem[]>([]);
  const [billPreview, setBillPreview] = useState<UsageBillResult | null>(null);

  const selectedProfile = useMemo(
    () => profiles.find((p) => p.state === form.state) ?? profiles[0],
    [profiles, form.state],
  );

  useEffect(() => {
    solarApi
      .getProfiles()
      .then((list) => {
        if (list.length > 0) setProfiles(list);
      })
      .catch(() => {
        // Keep built-in defaults when offline
      });
  }, []);

  const loadHistory = async () => {
    if (!user) return;
    try {
      const items = await solarApi.getHistory();
      setHistory(items);
    } catch {
      // Ignore if backend unavailable
    }
  };

  useEffect(() => {
    void loadHistory();
  }, [user]);

  const runCalculation = async (payload: SolarCalculationInput) => {
    setCalculating(true);
    try {
      const apiRes = await solarApi.calculate(payload);
      setResult(apiRes);
      setIsOfflineEstimate(false);
      if (user && payload.save) {
        void loadHistory();
      }
    } catch {
      setResult(computeLocalSolarFallback(payload));
      setIsOfflineEstimate(true);
    } finally {
      setCalculating(false);
    }
  };

  useEffect(() => {
    void runCalculation({ ...form, save: false });
  }, []);

  const handleSimulateBill = async () => {
    try {
      const bill = await solarApi.simulateUsageBill({
        customer_name: user?.full_name || 'SolarConnect Homeowner',
        state: result.inputs.state,
        discom: result.inputs.discom,
        sanctioned_load_kw: Math.max(2, Math.ceil(result.sizing.recommended_kw)),
        solar_capacity_kw: result.sizing.recommended_kw,
        total_consumption_kwh: result.sizing.monthly_consumption_kwh,
        tariff_inr_per_kwh: result.inputs.tariff_inr_per_kwh,
      });
      setBillPreview(bill);
    } catch {
      setBillPreview(
        computeLocalBillFallback(
          user?.full_name || 'SolarConnect Homeowner',
          result.inputs.state,
          result.inputs.discom,
          result.sizing.recommended_kw,
          result.sizing.monthly_consumption_kwh,
          result.inputs.tariff_inr_per_kwh,
        ),
      );
    }
  };

  return (
    <div className="min-h-screen bg-canvas">
      <PublicNavbar />

      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <Badge tone="solar">
              <Calculator className="h-3.5 w-3.5" /> Engineering &amp; Financial Engine
            </Badge>
            <h1 className="mt-3 font-display text-3xl font-extrabold text-forest-950 sm:text-4xl">
              Solar Energy, Installation Cost &amp; 25-Year ROI Calculator
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-slate-600">
              Size your rooftop solar array using regional DISCOM tariffs, PM Surya Ghar residential
              subsidy slabs, net-metering export credits, and 25-year degradation curves.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {isOfflineEstimate && <Badge tone="amber">Local Fallback Preview</Badge>}
            <Button variant="outline" onClick={() => navigate('/3d-design')}>
              Design in 3D <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-12">
          {/* Left Controls */}
          <Card className="h-fit lg:col-span-4">
            <h2 className="font-display text-lg font-bold text-forest-950">System Parameters</h2>
            <form
              className="mt-4 space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                void runCalculation({ ...form, save: true });
              }}
            >
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">State</label>
                  <select
                    value={form.state}
                    onChange={(e) => {
                      const nextState = e.target.value;
                      const prof = profiles.find((p) => p.state === nextState);
                      setForm((prev) => ({
                        ...prev,
                        state: nextState,
                        discom: prof?.discoms[0] || 'DISCOM',
                        tariff_override_inr: undefined,
                      }));
                    }}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                  >
                    {profiles.map((p) => (
                      <option key={p.state} value={p.state}>
                        {p.state}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">DISCOM</label>
                  <select
                    value={form.discom}
                    onChange={(e) => setForm((prev) => ({ ...prev, discom: e.target.value }))}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                  >
                    {selectedProfile.discoms.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Property Type</label>
                  <select
                    value={form.property_type}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        property_type: e.target.value as 'residential' | 'commercial',
                      }))
                    }
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                  >
                    <option value="residential">Residential</option>
                    <option value="commercial">Commercial</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">System Type</label>
                  <select
                    value={form.system_type}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        system_type: e.target.value as 'on_grid' | 'hybrid' | 'off_grid',
                      }))
                    }
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                  >
                    <option value="on_grid">On-Grid (Net Meter)</option>
                    <option value="hybrid">Hybrid + Battery</option>
                    <option value="off_grid">Off-Grid</option>
                  </select>
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs font-semibold text-slate-700">
                  <label htmlFor="calc-bill">Monthly Electricity Bill</label>
                  <span className="text-forest-900">{formatINR(form.monthly_bill_inr)}</span>
                </div>
                <input
                  id="calc-bill"
                  type="range"
                  min={800}
                  max={35000}
                  step={200}
                  value={form.monthly_bill_inr}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, monthly_bill_inr: Number(e.target.value) }))
                  }
                  className="mt-1.5 w-full accent-forest-900"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs font-semibold text-slate-700">
                  <label htmlFor="calc-area">Shadow-Free Roof Area</label>
                  <span className="text-forest-900">{form.roof_area_sqft} sq.ft</span>
                </div>
                <input
                  id="calc-area"
                  type="range"
                  min={120}
                  max={3500}
                  step={50}
                  value={form.roof_area_sqft}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, roof_area_sqft: Number(e.target.value) }))
                  }
                  className="mt-1.5 w-full accent-forest-900"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Shading Level</label>
                  <select
                    value={form.shading_level}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        shading_level: e.target.value as 'none' | 'light' | 'moderate',
                      }))
                    }
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                  >
                    <option value="none">No Shading (100%)</option>
                    <option value="light">Light Shade (90%)</option>
                    <option value="moderate">Moderate Shade (78%)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">Panel Wattage</label>
                  <select
                    value={form.panel_wattage_wp}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, panel_wattage_wp: Number(e.target.value) }))
                    }
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                  >
                    <option value={540}>540 Wp Mono-PERC</option>
                    <option value={550}>550 Wp TOPCon</option>
                    <option value={450}>450 Wp Standard</option>
                  </select>
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs font-semibold text-slate-700">
                  <label htmlFor="calc-self">Daytime Self-Consumption</label>
                  <span>{Math.round(form.self_consumption_ratio * 100)}%</span>
                </div>
                <input
                  id="calc-self"
                  type="range"
                  min={25}
                  max={95}
                  step={5}
                  value={Math.round(form.self_consumption_ratio * 100)}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      self_consumption_ratio: Number(e.target.value) / 100,
                    }))
                  }
                  className="mt-1.5 w-full accent-forest-900"
                />
              </div>

              <Button type="submit" size="lg" className="w-full" disabled={calculating}>
                {calculating ? 'Calculating...' : 'Calculate & Save ROI Report'}
              </Button>
            </form>
          </Card>

          {/* Right Results Dashboard */}
          <div className="space-y-6 lg:col-span-8">
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard
                label="Recommended System"
                value={`${result.sizing.recommended_kw} kW`}
                hint={`${result.sizing.panel_count} panels • ${result.sizing.required_area_sqft} sq.ft`}
                icon={<SunMedium className="h-5 w-5" />}
              />
              <StatCard
                label="Net Installation Cost"
                value={formatINR(result.financials.net_cost_inr)}
                hint={
                  result.financials.subsidy_inr > 0
                    ? `After ${formatINR(result.financials.subsidy_inr)} subsidy`
                    : 'Gross project estimate'
                }
                icon={<IndianRupee className="h-5 w-5" />}
              />
              <StatCard
                label="Year 1 Savings"
                value={formatINR(result.financials.year1_net_savings_inr)}
                hint={`~${formatINR(result.financials.estimated_monthly_savings_inr)} / month`}
                icon={<Zap className="h-5 w-5" />}
              />
              <StatCard
                label="Payback & 25-Yr ROI"
                value={`${result.financials.payback_years} yrs`}
                hint={`${result.financials.roi_25yr_pct}% lifetime ROI`}
                icon={<Clock className="h-5 w-5" />}
              />
            </div>

            {/* 25-Year Charts */}
            <Card>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-bold text-forest-950">
                    25-Year Financial &amp; Generation Curve
                  </h2>
                  <p className="text-xs text-slate-500">
                    Includes 0.6%/yr panel degradation and 4.5%/yr DISCOM tariff escalation
                  </p>
                </div>
                <div className="flex rounded-xl bg-forest-50 p-1 text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => setChartTab('cashflow')}
                    className={`rounded-lg px-3 py-1.5 ${
                      chartTab === 'cashflow' ? 'bg-white text-forest-950 shadow-sm' : 'text-slate-600'
                    }`}
                  >
                    Cumulative Cashflow
                  </button>
                  <button
                    type="button"
                    onClick={() => setChartTab('generation')}
                    className={`rounded-lg px-3 py-1.5 ${
                      chartTab === 'generation' ? 'bg-white text-forest-950 shadow-sm' : 'text-slate-600'
                    }`}
                  >
                    Annual Savings &amp; kWh
                  </button>
                </div>
              </div>

              <div className="mt-5 h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  {chartTab === 'cashflow' ? (
                    <AreaChart data={result.yearly_projection}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="year" tickFormatter={(v) => `Y${v}`} fontSize={12} />
                      <YAxis
                        tickFormatter={(v) => `₹${Math.round(Number(v) / 1000)}k`}
                        fontSize={12}
                      />
                      <Tooltip
                        formatter={(value: number, name: string) => [
                          formatINR(value),
                          name === 'cumulative_savings_inr' ? 'Cumulative Savings' : 'Net Cashflow',
                        ]}
                        labelFormatter={(label) => `Year ${label}`}
                      />
                      <Area
                        type="monotone"
                        dataKey="cumulative_savings_inr"
                        stroke="#0D3B2E"
                        fill="#D5ECE0"
                        strokeWidth={2}
                      />
                      <Area
                        type="monotone"
                        dataKey="net_cashflow_inr"
                        stroke="#65A30D"
                        fill="#BEF264"
                        fillOpacity={0.35}
                        strokeWidth={2}
                      />
                    </AreaChart>
                  ) : (
                    <BarChart data={result.yearly_projection}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="year" tickFormatter={(v) => `Y${v}`} fontSize={12} />
                      <YAxis
                        tickFormatter={(v) => `₹${Math.round(Number(v) / 1000)}k`}
                        fontSize={12}
                      />
                      <Tooltip
                        formatter={(value: number, name: string) => [
                          name === 'generation_kwh' ? `${value.toLocaleString()} kWh` : formatINR(value),
                          name === 'generation_kwh' ? 'Generation' : 'Annual Net Savings',
                        ]}
                        labelFormatter={(label) => `Year ${label}`}
                      />
                      <Bar dataKey="annual_savings_inr" fill="#0D3B2E" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  )}
                </ResponsiveContainer>
              </div>
            </Card>

            {/* Cost Breakdown + Carbon + Usage Bill Preview */}
            <div className="grid gap-6 md:grid-cols-2">
              <Card>
                <h3 className="font-display text-base font-bold text-forest-950">
                  Cost, Subsidy &amp; 25-Year Profit Summary
                </h3>
                <dl className="mt-4 space-y-2.5 text-sm">
                  <div className="flex justify-between">
                    <dt className="text-slate-600">Gross System Cost ({result.inputs.system_type})</dt>
                    <dd className="font-semibold">{formatINR(result.financials.gross_cost_inr)}</dd>
                  </div>
                  <div className="flex justify-between text-forest-700">
                    <dt>PM Surya Ghar Subsidy</dt>
                    <dd className="font-semibold">- {formatINR(result.financials.subsidy_inr)}</dd>
                  </div>
                  <div className="flex justify-between border-t border-slate-100 pt-2 font-bold text-forest-950">
                    <dt>Net Out-of-Pocket Investment</dt>
                    <dd>{formatINR(result.financials.net_cost_inr)}</dd>
                  </div>
                  <div className="flex justify-between pt-1">
                    <dt className="text-slate-600">25-Year Gross Savings</dt>
                    <dd className="font-semibold">
                      {formatINR(result.financials.total_25yr_savings_inr)}
                    </dd>
                  </div>
                  <div className="flex justify-between font-bold text-solar-600">
                    <dt>25-Year Net Profit</dt>
                    <dd>{formatINR(result.financials.net_25yr_profit_inr)}</dd>
                  </div>
                </dl>
              </Card>

              <Card className="flex flex-col justify-between bg-forest-950 text-white">
                <div>
                  <div className="flex items-center gap-2 text-solar-400">
                    <Leaf className="h-4 w-4" />
                    <span className="text-xs font-bold uppercase tracking-wider">
                      Environmental &amp; Billing Impact
                    </span>
                  </div>
                  <div className="mt-4 grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-xs text-slate-300">25-Year Clean Power</p>
                      <p className="mt-1 font-display text-xl font-bold">
                        {Math.round(result.environmental.total_25yr_generation_kwh / 1000)} MWh
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-300">CO₂ Offset</p>
                      <p className="mt-1 font-display text-xl font-bold text-solar-400">
                        {result.environmental.co2_offset_tonnes} tonnes
                      </p>
                    </div>
                  </div>
                  <p className="mt-3 text-xs text-slate-300">
                    Equivalent to planting roughly{' '}
                    <strong className="text-white">
                      {result.environmental.trees_equivalent.toLocaleString()}
                    </strong>{' '}
                    mature trees.
                  </p>
                </div>

                <Button
                  variant="secondary"
                  className="mt-5 w-full"
                  onClick={handleSimulateBill}
                >
                  <FileText className="h-4 w-4" /> Simulate Monthly Net-Metering Bill
                </Button>
              </Card>
            </div>

            {billPreview && (
              <Card className="border-forest-900/20 bg-forest-50/40">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <Badge tone="forest">Estimated Net-Metering Usage Bill</Badge>
                    <h3 className="mt-2 font-display text-lg font-bold text-forest-950">
                      {billPreview.discom} ({billPreview.state}) — Monthly Comparison
                    </h3>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-slate-500">Estimated Monthly Savings</p>
                    <p className="font-display text-xl font-extrabold text-forest-900">
                      {formatINR(billPreview.monthly_savings_inr)}
                    </p>
                  </div>
                </div>
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <div className="rounded-xl bg-white p-4">
                    <p className="text-xs font-bold uppercase text-slate-400">Without Solar</p>
                    <p className="mt-1 font-display text-2xl font-bold text-slate-800">
                      {formatINR(billPreview.without_solar.total_bill_inr)}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Grid Consumption: {billPreview.energy_summary.total_consumption_kwh} kWh
                    </p>
                  </div>
                  <div className="rounded-xl bg-white p-4 ring-1 ring-forest-900/15">
                    <p className="text-xs font-bold uppercase text-forest-700">With Solar Net-Metering</p>
                    <p className="mt-1 font-display text-2xl font-bold text-forest-950">
                      {formatINR(billPreview.with_solar.net_payable_inr)}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Export Credit: {formatINR(billPreview.with_solar.export_credit_inr)} (
                      {billPreview.energy_summary.grid_export_kwh} kWh exported)
                    </p>
                  </div>
                </div>
                <p className="mt-3 text-[11px] text-slate-500">{billPreview.disclaimer}</p>
              </Card>
            )}

            {user && history.length > 0 && (
              <Card>
                <div className="flex items-center gap-2">
                  <History className="h-4 w-4 text-forest-800" />
                  <h3 className="font-display text-base font-bold text-forest-950">
                    Your Saved ROI Runs
                  </h3>
                </div>
                <div className="mt-3 divide-y divide-slate-100">
                  {history.slice(0, 5).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setResult(item.result_payload)}
                      className="flex w-full items-center justify-between py-2.5 text-left text-sm hover:bg-forest-50/50"
                    >
                      <span>
                        <strong>{item.recommended_kw} kW</strong> ({item.state} • {item.discom})
                      </span>
                      <span className="text-xs text-slate-600">
                        Net {formatINR(item.net_cost_inr)} • Payback {item.payback_years} yrs
                      </span>
                    </button>
                  ))}
                </div>
              </Card>
            )}

            <p className="text-xs text-slate-500">{result.disclaimer}</p>
          </div>
        </div>
      </div>

      <Footer />
    </div>
  );
};

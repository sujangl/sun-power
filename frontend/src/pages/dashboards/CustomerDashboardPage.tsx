import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Activity,
  Box,
  Calculator,
  Car,
  FileText,
  Gauge,
  IndianRupee,
  Leaf,
  ShieldCheck,
  Sparkles,
  SunMedium,
  Zap,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { QuickActionPanel } from '../../components/layout/QuickActionPanel';
import { EnergyAnalyticsSection } from '../../components/dashboard/EnergyAnalyticsSection';
import { SolarToEvFlowCard } from '../../components/dashboard/SolarToEvFlowCard';
import { RooftopAndSavingsSection } from '../../components/dashboard/RooftopAndSavingsSection';
import {
  WorkspaceNotificationsSection,
  WorkspaceSettingsSection,
} from '../../components/layout/WorkspaceSharedSections';
import { ROLE_WORKSPACE_CONFIGS } from '../../config/dashboardNav';
import { useAuth } from '../../contexts/AuthContext';
import { dashboardApi } from '../../services/dashboardApi';
import { ecosystemApi, type VendorProfile } from '../../services/ecosystemApi';
import { rooftopApi } from '../../services/rooftopApi';
import type { HomeownerDashboardData } from '../../types/dashboard';
import { Badge, Button, Card, StatCard } from '../../components/ui/Primitives';
import {
  DashboardEmptyState,
  DashboardErrorState,
  DashboardSkeleton,
} from '../../components/ui/DashboardStates';

export const CustomerDashboardPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { section = 'overview' } = useParams<{ section?: string }>();

  const [data, setData] = useState<HomeownerDashboardData | null>(null);
  const [vendors, setVendors] = useState<VendorProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Add property inline form
  const [propName, setPropName] = useState('');
  const [propAddress, setPropAddress] = useState('');
  const [propLength, setPropLength] = useState(12);
  const [propWidth, setPropWidth] = useState(9);
  const [propStatus, setPropStatus] = useState<string | null>(null);

  // AI Solar Adviser Q&A
  const [adviserPrompt, setAdviserPrompt] = useState('');
  const [adviserReply, setAdviserReply] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [res, vList] = await Promise.all([
        dashboardApi.getHomeowner(),
        ecosystemApi.listVendors().catch(() => []),
      ]);
      setData(res);
      setVendors(vList);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load homeowner dashboard.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const config = ROLE_WORKSPACE_CONFIGS.customer;
  const currentNav = config.navItems.find((i) => i.slug === section) || config.navItems[0];

  const handleAddProperty = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await rooftopApi.createProperty({
        name: propName,
        property_type: 'residential',
        address: propAddress,
        city: user?.city || 'Bengaluru',
        state: user?.state || 'Karnataka',
        latitude: 12.9784,
        longitude: 77.6408,
        roof_length_m: propLength,
        roof_width_m: propWidth,
        roof_type: 'flat_rcc',
        parapet_height_m: 0.9,
      });
      setPropName('');
      setPropAddress('');
      setPropStatus('Property added and rooftop suitability scored.');
      void loadData();
    } catch {
      setPropStatus('Could not create property profile.');
    }
  };

  const handleAdviserAsk = (e: React.FormEvent) => {
    e.preventDefault();
    const cap = data?.summary.solar_capacity_kw ?? 3;
    const kwh = data?.summary.estimated_monthly_kwh ?? 375;
    setAdviserReply(
      `Based on your ${cap} kW rooftop profile (~${kwh} kWh/mo), pairing a 3–5 kW grid-tied system under PM Surya Ghar yields up to ₹78,000 subsidy. Question noted: "${adviserPrompt}". Tip: Clean panels every 14 days and schedule daytime EV charging between 11:00–15:00 to maximize self-consumption.`,
    );
  };

  const renderSection = () => {
    if (loading) return <DashboardSkeleton />;
    if (error || !data) {
      return <DashboardErrorState message={error || 'No data returned.'} onRetry={loadData} />;
    }

    const s = data.summary;

    switch (section) {
      case 'my-properties':
        return (
          <div className="grid gap-6 lg:grid-cols-12">
            <Card className="lg:col-span-5">
              <h2 className="font-display text-lg font-bold text-forest-950">Add Rooftop Property</h2>
              <form onSubmit={handleAddProperty} className="mt-4 space-y-3 text-xs">
                <input
                  type="text"
                  required
                  value={propName}
                  onChange={(e) => setPropName(e.target.value)}
                  placeholder="Property name (e.g., Indiranagar Residence)"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  required
                  value={propAddress}
                  onChange={(e) => setPropAddress(e.target.value)}
                  placeholder="Street address"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-semibold text-slate-700">Length (m)</label>
                    <input
                      type="number"
                      value={propLength}
                      onChange={(e) => setPropLength(Number(e.target.value))}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="font-semibold text-slate-700">Width (m)</label>
                    <input
                      type="number"
                      value={propWidth}
                      onChange={(e) => setPropWidth(Number(e.target.value))}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    />
                  </div>
                </div>
                <Button type="submit">Save Property</Button>
                {propStatus && <p className="font-semibold text-forest-800">{propStatus}</p>}
              </form>
            </Card>
            <Card className="lg:col-span-7">
              <h2 className="font-display text-lg font-bold text-forest-950">
                Registered Properties ({data.properties.length})
              </h2>
              {data.properties.length === 0 ? (
                <div className="mt-4">
                  <DashboardEmptyState
                    title="No properties added yet"
                    description="Register your roof dimensions to compute suitability scores and 3D panel capacity."
                  />
                </div>
              ) : (
                <div className="mt-4 space-y-3">
                  {data.properties.map((p) => (
                    <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 p-4 text-xs">
                      <div>
                        <p className="font-bold text-forest-950">{p.name}</p>
                        <p className="text-slate-500">
                          {p.property_type} • {p.city} • {Math.round(p.usable_area_sqft)} sq ft usable
                        </p>
                      </div>
                      <Badge tone="solar">{p.suitability_score}/100 Suitability</Badge>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        );

      case 'ai-rooftop-analysis':
      case '3d-solar-studio':
      case 'solar-cost-calculator':
      case 'government-schemes':
      case 'neighbourhood-community':
      case 'ev-charging': {
        const externalRouteMap: Record<string, { route: string; cta: string; desc: string }> = {
          'ai-rooftop-analysis': {
            route: '/rooftop-analysis',
            cta: 'Open AI Rooftop Satellite Analyzer',
            desc: 'Trace polygon roof boundaries, compute parapet shadow clearances, and score suitability.',
          },
          '3d-solar-studio': {
            route: '/3d-design',
            cta: 'Launch Interactive 3D Solar Studio',
            desc: 'Place 540Wp panels interactively in WebGL Three.js with real-time sun-angle shadows.',
          },
          'solar-cost-calculator': {
            route: '/calculator',
            cta: 'Open 25-Year ROI & Subsidy Calculator',
            desc: 'Calculate PM Surya Ghar subsidy slabs, payback period, and monthly electricity bill offset.',
          },
          'government-schemes': {
            route: '/schemes',
            cta: 'Check Subsidy & Net-Metering Schemes',
            desc: 'Check eligibility for PM Surya Ghar: Muft Bijli Yojana and DISCOM net-metering tariffs.',
          },
          'neighbourhood-community': {
            route: '/community',
            cta: 'Open Neighbourhood Solar Collectives',
            desc: 'Join bulk community procurement groups near your locality for 10–22% EPC discounts.',
          },
          'ev-charging': {
            route: '/ev-charging',
            cta: 'Open EV Charging Marketplace',
            desc: 'Browse solar-powered neighborhood AC/DC chargers or activate your EV Owner workspace.',
          },
        };
        const meta = externalRouteMap[section];
        return (
          <Card className="p-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <Badge tone="forest">Integrated Module</Badge>
                <h2 className="mt-2 font-display text-xl font-bold text-forest-950">
                  {currentNav.label}
                </h2>
                <p className="mt-1 max-w-2xl text-sm text-slate-600">{meta.desc}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button onClick={() => navigate(meta.route)}>{meta.cta}</Button>
                <Button variant="outline" onClick={() => navigate('/ev-rescue')}>
                  EV Rescue SOS
                </Button>
              </div>
            </div>
            <div className="mt-6 grid gap-4 sm:grid-cols-3">
              <StatCard label="Solar Capacity" value={`${s.solar_capacity_kw} kW`} icon={<SunMedium className="h-5 w-5" />} />
              <StatCard label="3D Designs Saved" value={`${s.designs_count}`} icon={<Box className="h-5 w-5" />} />
              <StatCard label="ROI Reports Saved" value={`${s.calculations_count}`} icon={<Calculator className="h-5 w-5" />} />
            </div>
          </Card>
        );
      }

      case 'solar-marketplace':
        return (
          <Card>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold text-forest-950">
                Verified Solar Marketplace Vendors ({vendors.length})
              </h2>
              <Button size="sm" onClick={() => navigate('/vendors')}>
                Request Custom Quote
              </Button>
            </div>
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              {vendors.map((v) => (
                <div key={v.id} className="rounded-xl border border-slate-200 p-4 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-forest-950">{v.company_name}</span>
                    <Badge tone="solar">{v.rating_avg.toFixed(1)} ★</Badge>
                  </div>
                  <p className="mt-1 text-slate-600">
                    {v.city}, {v.state} • ₹{v.price_per_kw_inr.toLocaleString('en-IN')}/kW • {v.warranty_years}-yr warranty
                  </p>
                </div>
              ))}
            </div>
          </Card>
        );

      case 'my-quotations':
        return (
          <Card>
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-forest-950">My Solar Quotations</h2>
              <Button size="sm" onClick={() => navigate('/vendors')}>
                Request New Quotation
              </Button>
            </div>
            {data.recent_quotations.length === 0 ? (
              <div className="mt-4">
                <DashboardEmptyState
                  title="No quotations requested yet"
                  description="Compare MNRE-empanelled EPC vendors and request itemized system pricing."
                  actionLabel="Browse Solar Marketplace"
                  onAction={() => navigate('/dashboard/homeowner/solar-marketplace')}
                />
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                {data.recent_quotations.map((q) => (
                  <div key={q.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 p-4 text-xs">
                    <div>
                      <p className="font-bold text-forest-950">
                        {q.vendor_name} • {q.system_kw} kW
                      </p>
                      <p className="text-slate-500">
                        {q.quoted_total_inr ? `Quoted: ₹${q.quoted_total_inr.toLocaleString('en-IN')}` : 'Awaiting vendor price'}
                      </p>
                    </div>
                    <Badge tone={q.status === 'quoted' ? 'solar' : 'amber'}>{q.status}</Badge>
                  </div>
                ))}
              </div>
            )}
          </Card>
        );

      case 'installation-tracker':
        return (
          <Card>
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-forest-950">13-Stage Installation Tracker</h2>
              <Button size="sm" variant="outline" onClick={() => navigate('/installation-guide')}>
                Open Full 13-Stage Guide
              </Button>
            </div>
            {data.installations.length === 0 ? (
              <div className="mt-4">
                <DashboardEmptyState
                  title="No active installations"
                  description="Accept a vendor quotation to begin tracking your 13-stage DISCOM & installation pipeline."
                />
              </div>
            ) : (
              <div className="mt-4 space-y-4">
                {data.installations.map((proj) => (
                  <div key={proj.id} className="rounded-xl border border-forest-900/15 bg-forest-50/50 p-4 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-forest-950">
                        {proj.title} ({proj.system_kw} kW)
                      </span>
                      <Badge tone="solar">Stage {proj.current_stage} / 13</Badge>
                    </div>
                    <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                      <div
                        className="h-full rounded-full bg-forest-800"
                        style={{ width: `${Math.round((proj.current_stage / 13) * 100)}%` }}
                      />
                    </div>
                    <p className="mt-2 text-slate-600">
                      Vendor: {proj.vendor_name} • {proj.stage_notes || 'In progress'}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </Card>
        );

      case 'expert-consultation':
        return (
          <Card>
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-forest-950">Expert Consultations</h2>
              <Button size="sm" onClick={() => navigate('/experts')}>
                Book New Session
              </Button>
            </div>
            {data.upcoming_appointments.length === 0 ? (
              <div className="mt-4">
                <DashboardEmptyState
                  title="No upcoming expert sessions"
                  description="Schedule a 1-on-1 engineering review with an MNRE-certified consultant."
                  actionLabel="Book Solar Expert"
                  onAction={() => navigate('/experts')}
                />
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                {data.upcoming_appointments.map((a) => (
                  <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 p-4 text-xs">
                    <div>
                      <p className="font-bold text-forest-950">{a.topic}</p>
                      <p className="text-slate-500">
                        {a.expert_name} • {a.scheduled_date} ({a.scheduled_slot})
                      </p>
                    </div>
                    <Badge tone="forest">{a.status}</Badge>
                  </div>
                ))}
              </div>
            )}
          </Card>
        );

      case 'solar-monitoring':
      case 'reports':
        return (
          <Card>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-bold text-forest-950">
                  {section === 'reports' ? 'Monthly Solar Generation & Savings Report' : 'Solar Monitoring'}
                </h2>
                <p className="text-xs text-slate-500">
                  Simulated monthly curve scaled to your {s.solar_capacity_kw} kW system profile.
                </p>
              </div>
              <Badge tone="amber">Simulated Telemetry Demo</Badge>
            </div>
            <div className="mt-4 h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.monitoring_series}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Area type="monotone" dataKey="generation_kwh" stroke="#0d3b2e" fill="#a3e635" fillOpacity={0.45} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Card>
        );

      case 'ai-solar-adviser':
        return (
          <Card>
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-forest-800" />
              <h2 className="font-display text-lg font-bold text-forest-950">AI Solar Adviser</h2>
            </div>
            <p className="mt-1 text-xs text-slate-600">
              Ask questions tailored to your {s.solar_capacity_kw} kW system and Bengaluru solar irradiation profile.
            </p>
            <form onSubmit={handleAdviserAsk} className="mt-4 flex flex-wrap gap-2">
              <input
                type="text"
                required
                value={adviserPrompt}
                onChange={(e) => setAdviserPrompt(e.target.value)}
                placeholder="Ask about battery sizing, net-metering, or panel cleaning..."
                className="min-w-[240px] flex-1 rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              <Button type="submit">Ask Adviser</Button>
            </form>
            {adviserReply && (
              <div className="mt-4 rounded-xl border border-forest-900/15 bg-forest-50 p-4 text-xs text-forest-950">
                {adviserReply}
              </div>
            )}
          </Card>
        );

      case 'maintenance':
        return (
          <Card>
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-forest-800" />
              <h2 className="font-display text-lg font-bold text-forest-950">Preventive Maintenance Checklist</h2>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 text-xs">
              {[
                { task: 'Module glass wet cleaning', cadence: 'Every 14 days', status: 'Due in 4 days' },
                { task: 'String inverter DC isolator check', cadence: 'Quarterly', status: 'Healthy' },
                { task: 'Earthing & lightning arrester inspection', cadence: 'Semi-annual', status: 'Scheduled' },
                { task: 'Bi-directional net-meter export reconciliation', cadence: 'Monthly', status: 'Synced' },
              ].map((m) => (
                <div key={m.task} className="rounded-xl border border-slate-200 p-4">
                  <p className="font-bold text-forest-950">{m.task}</p>
                  <p className="mt-1 text-slate-500">Cadence: {m.cadence}</p>
                  <Badge tone="forest">{m.status}</Badge>
                </div>
              ))}
            </div>
          </Card>
        );

      case 'notifications':
        return (
          <WorkspaceNotificationsSection
            notifications={data.notifications}
            onRefresh={loadData}
            roleScope="customer"
          />
        );

      case 'settings':
        return <WorkspaceSettingsSection />;

      default: {
        const annualKwhEst = Math.round(s.estimated_monthly_kwh * 12);
        const currentEstKw = Number((s.solar_capacity_kw * 0.72).toFixed(2));
        const annualCo2Kg = Math.round(annualKwhEst * 0.82);
        const evEnergyKwh = Math.round((s.ev_host_earnings_inr ?? 0) / 14 + 28);

        return (
          <div className="space-y-6">
            <QuickActionPanel actions={config.quickActions} />

            {/* Section C: 7 Energy-Tech KPI Cards */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard
                label="Total Solar Generated"
                value={`${annualKwhEst.toLocaleString('en-IN')} kWh`}
                numericValue={annualKwhEst}
                suffix=" kWh"
                trend="Annual Est."
                hint="Cumulative annual yield estimate"
                iconTone="gold"
                icon={<SunMedium className="h-5 w-5" />}
              />
              <StatCard
                label="Current Production (Est.)"
                value={`${currentEstKw} kW`}
                numericValue={currentEstKw}
                decimals={2}
                suffix=" kW"
                trend="Peak Demo"
                hint="Simulated daylight output"
                iconTone="gold"
                icon={<Zap className="h-5 w-5" />}
              />
              <StatCard
                label="Estimated Monthly Savings"
                value={`₹${s.estimated_monthly_savings_inr.toLocaleString('en-IN')}`}
                numericValue={s.estimated_monthly_savings_inr}
                prefix="₹"
                trend={`Stage: ${s.installation_status}`}
                hint={`${s.quotations_count} quotes • ${s.appointments_count} calls`}
                iconTone="gold"
                icon={<IndianRupee className="h-5 w-5" />}
              />
              <StatCard
                label="Solar System Capacity"
                value={`${s.solar_capacity_kw} kW`}
                hint={`${s.designs_count} 3D designs • ${s.properties_count} properties`}
                iconTone="neutral"
                icon={<Activity className="h-5 w-5" />}
              />
              <StatCard
                label="Carbon Avoided"
                value={`${annualCo2Kg.toLocaleString('en-IN')} kg`}
                numericValue={annualCo2Kg}
                suffix=" kg"
                trend="CO₂ / yr"
                hint={`Rooftop: ${s.rooftop_assessment_status}`}
                iconTone="gold"
                icon={<Leaf className="h-5 w-5" />}
              />
              <StatCard
                label="EV Charging Energy"
                value={`${evEnergyKwh} kWh`}
                numericValue={evEnergyKwh}
                suffix=" kWh"
                hint={
                  s.ev_host_earnings_inr !== null
                    ? `Host net ₹${s.ev_host_earnings_inr.toLocaleString('en-IN')}`
                    : 'Solar-assisted EV allocation'
                }
                iconTone="red"
                icon={<Car className="h-5 w-5" />}
              />
              <StatCard
                label="Solar Utilization"
                value="84%"
                numericValue={84}
                suffix="%"
                trend="Optimal"
                hint="Self-consumption + EV split"
                iconTone="gold"
                icon={<Gauge className="h-5 w-5" />}
              />
              <StatCard
                label="Quotations & Sessions"
                value={`${s.quotations_count} / ${s.appointments_count}`}
                hint={`${s.unread_notifications} unread notifications`}
                iconTone="neutral"
                icon={<FileText className="h-5 w-5" />}
              />
            </div>

            {/* Section D: Multi-Range Energy Analytics */}
            <EnergyAnalyticsSection
              solarCapacityKw={s.solar_capacity_kw}
              monthlySeries={data.monitoring_series}
            />

            {/* Section F: Solar-to-EV Ecosystem Energy Flow */}
            <SolarToEvFlowCard
              solarCapacityKw={s.solar_capacity_kw}
              evChargedKwh={evEnergyKwh}
              evSessionsCount={s.ev_host_earnings_inr ? 1 : 0}
            />

            {/* Sections E & G: Rooftop Solar Assessment & Savings/Sustainability */}
            <RooftopAndSavingsSection
              property={data.properties[0]}
              solarCapacityKw={s.solar_capacity_kw}
              monthlyKwh={s.estimated_monthly_kwh}
              monthlySavingsInr={s.estimated_monthly_savings_inr}
            />

            {/* Operational Notifications & Recent Vendor Quotations */}
            <div className="grid gap-6 lg:grid-cols-12">
              <Card className="lg:col-span-6">
                <h2 className="font-display text-lg font-bold text-forest-950">
                  Notifications &amp; Next Milestones
                </h2>
                <div className="mt-3 space-y-2.5 text-xs">
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <p className="font-bold text-forest-950">
                      Rooftop Assessment: {s.rooftop_assessment_status}
                    </p>
                    <p className="mt-0.5 text-slate-600">
                      Installation Status: {s.installation_status}
                    </p>
                  </div>
                  {data.notifications.slice(0, 3).map((n) => (
                    <div key={n.id} className="rounded-xl border border-slate-200 p-3">
                      <p className="font-bold text-forest-950">{n.title}</p>
                      <p className="mt-0.5 text-slate-600">{n.message}</p>
                    </div>
                  ))}
                  {data.upcoming_appointments.slice(0, 2).map((a) => (
                    <div
                      key={a.id}
                      className="flex items-center justify-between rounded-xl border border-slate-200 p-3"
                    >
                      <div>
                        <p className="font-bold text-forest-950">{a.topic}</p>
                        <p className="text-slate-500">
                          {a.scheduled_date} • {a.expert_name}
                        </p>
                      </div>
                      <Badge tone="forest">{a.status}</Badge>
                    </div>
                  ))}
                </div>
              </Card>

              <Card className="lg:col-span-6">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-lg font-bold text-forest-950">
                    Recent Vendor Quotations
                  </h2>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => navigate('/dashboard/homeowner/my-quotations')}
                  >
                    View All
                  </Button>
                </div>
                {data.recent_quotations.length === 0 ? (
                  <p className="mt-4 text-xs text-slate-500">
                    No quotations requested yet. Explore the Solar Marketplace to compare EPC quotes.
                  </p>
                ) : (
                  <div className="mt-3 grid gap-3 sm:grid-cols-2 text-xs">
                    {data.recent_quotations.slice(0, 4).map((q) => (
                      <div key={q.id} className="rounded-xl border border-slate-200 p-3">
                        <p className="font-bold text-forest-950">{q.vendor_name}</p>
                        <p className="mt-0.5 text-slate-600">
                          {q.system_kw} kW • {q.status}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </div>
          </div>
        );
      }
    }
  };

  return (
    <DashboardLayout
      role="customer"
      title={`Welcome, ${user?.full_name || 'Homeowner'}`}
      subtitle={`${user?.city || 'Bengaluru'}, ${user?.state || 'Karnataka'} • Homeowner Solar & Clean Energy Workspace`}
      sectionLabel={currentNav.label}
      badges={{ notifications: data?.summary.unread_notifications ?? 0 }}
    >
      {renderSection()}
    </DashboardLayout>
  );
};

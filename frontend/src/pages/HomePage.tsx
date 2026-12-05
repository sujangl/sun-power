import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Box,
  Calculator,
  CalendarClock,
  CheckCircle2,
  PlugZap,
  ShieldCheck,
  Sparkles,
  Store,
  SunMedium,
  Zap,
} from 'lucide-react';
import { PublicNavbar } from '../components/layout/PublicNavbar';
import { Footer } from '../components/layout/Footer';
import { Badge, Button, Card } from '../components/ui/Primitives';

const CORE_MODULES = [
  {
    title: '3D Rooftop & Panel Designer',
    desc: 'Build your terrace in 3D, place solar panels interactively, simulate water-tank shading, and inspect DC cable & inverter routing.',
    icon: <Box className="h-5 w-5" />,
    to: '/3d-design',
    badge: 'Interactive 3D',
  },
  {
    title: 'Solar Savings & 25-Year ROI',
    desc: 'Compute generation, PM Surya Ghar subsidy slabs, net-metering export credits, payback period, and 25-year cumulative returns.',
    icon: <Calculator className="h-5 w-5" />,
    to: '/calculator',
    badge: 'Engineering Engine',
  },
  {
    title: '1-on-1 Solar Experts',
    desc: 'Browse vetted solar engineers and policy specialists, pick an availability window, and book 1-on-1 video consultations.',
    icon: <CalendarClock className="h-5 w-5" />,
    to: '/experts',
    badge: 'Verified Advisors',
  },
  {
    title: 'EV Charging Marketplace',
    desc: 'Discover private neighbourhood EV chargers by connector and kW rating, book slots, scan QR check-ins, and pay securely.',
    icon: <Zap className="h-5 w-5" />,
    to: '/ev-charging',
    badge: 'Peer-to-Peer EV',
  },
  {
    title: 'EV Host Earnings Hub',
    desc: 'List your home or commercial charger, manage incoming bookings, control active sessions, and track payouts in real time.',
    icon: <PlugZap className="h-5 w-5" />,
    to: '/dashboard/ev-host',
    badge: 'Host Monetization',
  },
  {
    title: 'Vendors, Schemes & Tracking',
    desc: 'Compare verified installer quotations, check MNRE/DISCOM subsidy eligibility, and follow a 13-stage installation tracker.',
    icon: <Store className="h-5 w-5" />,
    to: '/vendors',
    badge: 'Full Lifecycle',
  },
];

export const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const [monthlyBill, setMonthlyBill] = useState(4200);
  const [roofAreaSqFt, setRoofAreaSqFt] = useState(650);

  const avgTariff = 7.65;
  const monthlyKwh = Math.round(monthlyBill / avgTariff);
  const maxRoofKw = Math.max(1, Number((roofAreaSqFt / 100).toFixed(1)));
  const recommendedKw = Math.min(maxRoofKw, Math.max(1, Number((monthlyKwh / 128).toFixed(1))));
  const estAnnualSavings = Math.round(recommendedKw * 1480 * 7.2);
  const estSubsidy =
    recommendedKw <= 2
      ? Math.round(recommendedKw * 30000)
      : recommendedKw <= 3
        ? Math.round(60000 + (recommendedKw - 2) * 18000)
        : 78000;

  return (
    <div className="min-h-screen bg-canvas">
      <PublicNavbar />

      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-forest-900/10 bg-gradient-to-b from-forest-50/80 via-canvas to-canvas py-14 dark:border-white/10 dark:bg-[#090B0F] dark:from-[#15191F] dark:via-[#090B0F] dark:to-[#090B0F] sm:py-20">
        <div className="relative mx-auto grid max-w-7xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-12">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="lg:col-span-7"
          >
            <Badge tone="solar">
              <Sparkles className="h-3.5 w-3.5" /> Clean Energy &amp; Private EV Charging Ecosystem
            </Badge>
            <h1 className="mt-4 font-display text-4xl font-extrabold tracking-tight text-forest-950 sm:text-5xl lg:text-6xl">
              Design Your Solar Roof. Monetize Your EV Charger.
            </h1>
            <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg">
              SolarConnect brings 3D rooftop panel modeling, 25-year solar ROI engineering, 1-on-1
              expert consultations, and a peer-to-peer EV charging marketplace into one unified
              platform.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Button size="lg" onClick={() => navigate('/3d-design')}>
                Launch 3D Rooftop Studio <ArrowRight className="h-4 w-4" />
              </Button>
              <Button size="lg" variant="outline" onClick={() => navigate('/calculator')}>
                Calculate 25-Year ROI
              </Button>
              <Button size="lg" variant="secondary" onClick={() => navigate('/ev-charging')}>
                Explore EV Chargers
              </Button>
            </div>
            <div className="mt-6 flex flex-wrap items-center gap-5 text-xs font-medium text-slate-600">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-forest-700" /> Interactive 3D Shading &amp; Placement
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-forest-700" /> 1-on-1 Certified Solar Advisors
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-forest-700" /> Separate Role Dashboards
              </span>
            </div>
          </motion.div>

          {/* Instant Solar Potential Preview Card */}
          <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.45 }}
            className="lg:col-span-5"
          >
            <Card className="border-forest-900/15 bg-white p-6 shadow-card">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-forest-900 text-solar-400">
                    <SunMedium className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="font-display text-base font-bold text-forest-950">
                      Instant Rooftop Preview
                    </h2>
                    <p className="text-xs text-slate-500">Quick indicative sizing estimate</p>
                  </div>
                </div>
                <Badge tone="forest">Live</Badge>
              </div>

              <div className="mt-5 space-y-4">
                <div>
                  <div className="flex justify-between text-xs font-semibold text-slate-700">
                    <label htmlFor="preview-bill">Monthly Electricity Bill</label>
                    <span className="font-mono tabular-metric text-forest-900">
                      ₹{monthlyBill.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <input
                    id="preview-bill"
                    type="range"
                    min={1000}
                    max={25000}
                    step={250}
                    value={monthlyBill}
                    onChange={(e) => setMonthlyBill(Number(e.target.value))}
                    className="mt-2 w-full accent-forest-900"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs font-semibold text-slate-700">
                    <label htmlFor="preview-area">Available Terrace Area</label>
                    <span className="font-mono tabular-metric text-forest-900">
                      {roofAreaSqFt} sq.ft
                    </span>
                  </div>
                  <input
                    id="preview-area"
                    type="range"
                    min={150}
                    max={2500}
                    step={50}
                    value={roofAreaSqFt}
                    onChange={(e) => setRoofAreaSqFt(Number(e.target.value))}
                    className="mt-2 w-full accent-forest-900"
                  />
                </div>
              </div>

              <div className="mt-5 grid grid-cols-3 gap-3 rounded-2xl border border-white/10 bg-[#1B2028] p-4 text-white">
                <div>
                  <p className="text-[11px] text-[#9299A5]">System Size</p>
                  <p className="mt-1 font-mono text-lg font-bold tabular-metric text-[#FFC857]">
                    {recommendedKw} kW
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-[#9299A5]">Annual Savings</p>
                  <p className="mt-1 font-mono text-lg font-bold tabular-metric text-[#F5F5F5]">
                    ₹{(estAnnualSavings / 1000).toFixed(1)}k
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-[#9299A5]">Est. Subsidy</p>
                  <p className="mt-1 font-mono text-lg font-bold tabular-metric text-[#FFC857]">
                    ₹{(estSubsidy / 1000).toFixed(0)}k
                  </p>
                </div>
              </div>

              <Button
                className="mt-4 w-full"
                onClick={() =>
                  navigate(`/calculator?bill=${monthlyBill}&area=${roofAreaSqFt}`)
                }
              >
                Open Full 25-Year ROI Report <ArrowRight className="h-4 w-4" />
              </Button>
            </Card>
          </motion.div>
        </div>
      </section>

      {/* Core Modules Grid */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <Badge tone="forest">Platform Architecture</Badge>
            <h2 className="mt-3 font-display text-3xl font-extrabold text-forest-950">
              Everything Needed to Go Solar &amp; Host EV Charging
            </h2>
          </div>
          <Button variant="outline" onClick={() => navigate('/auth?mode=register')}>
            Create Free Account
          </Button>
        </div>

        <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {CORE_MODULES.map((mod, idx) => (
            <motion.div
              key={mod.title}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, delay: Math.min(idx * 0.04, 0.24) }}
            >
              <Card className="flex h-full flex-col justify-between transition-all duration-200 hover:-translate-y-0.5 hover:border-forest-900/25 hover:shadow-md">
                <div>
                  <div className="flex items-center justify-between">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-forest-50 text-forest-900">
                      {mod.icon}
                    </div>
                    <Badge tone="slate">{mod.badge}</Badge>
                  </div>
                  <h3 className="mt-4 font-display text-lg font-bold text-forest-950">
                    {mod.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{mod.desc}</p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate(mod.to)}
                  className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-forest-900 transition hover:text-forest-700"
                >
                  Open module <ArrowRight className="h-4 w-4" />
                </button>
              </Card>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Separate Dashboards Banner */}
      <section className="border-y border-forest-900/10 bg-white py-14">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-4 sm:px-6 lg:flex-row lg:items-center">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-forest-700">
              <ShieldCheck className="h-4 w-4" /> Role-Separated Workspaces
            </div>
              <h2 className="mt-2 font-display text-2xl font-extrabold text-forest-950 sm:text-3xl">
                Dedicated Dashboards for Homeowners, EV Owners, EV Hosts, Solar Experts, Vendors &amp; Admins
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                Sign in with one account and switch cleanly across your active role workspaces—or test
                all roles using our built-in demo accounts, plus 24x7 EV Rescue SOS dispatch.
              </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button size="lg" variant="secondary" onClick={() => navigate('/ev-rescue')}>
              EV Rescue SOS
            </Button>
            <Button size="lg" onClick={() => navigate('/auth')}>
              Sign in / Try Demo Roles
            </Button>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
};

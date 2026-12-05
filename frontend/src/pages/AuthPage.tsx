import React, { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { KeyRound, ShieldCheck, Sparkles, SunMedium, UserPlus } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { ApiError } from '../services/apiClient';
import type { User, UserRole } from '../types';
import { resolveDefaultDashboardPath } from '../config/dashboardNav';
import { PublicNavbar } from '../components/layout/PublicNavbar';
import { Badge, Button, Card } from '../components/ui/Primitives';

const DEMO_USERS: Array<{
  label: string;
  email: string;
  password: string;
  role: UserRole;
  desc: string;
}> = [
  {
    label: 'Homeowner / EV Driver',
    email: 'customer@solarconnect.demo',
    password: 'SolarDemo@123',
    role: 'customer',
    desc: 'Saved 3D designs, ROI reports, consultations & multi-role switch',
  },
  {
    label: 'EV Owner Workspace',
    email: 'evowner@solarconnect.demo',
    password: 'SolarDemo@123',
    role: 'ev_owner',
    desc: 'Charger discovery map, QR scan, sessions, receipts & EV profile',
  },
  {
    label: 'Private EV Charger Host',
    email: 'evhost@solarconnect.demo',
    password: 'SolarDemo@123',
    role: 'ev_host',
    desc: 'Charger management, incoming bookings & earnings ledger',
  },
  {
    label: 'Solar Energy Expert',
    email: 'expert@solarconnect.demo',
    password: 'SolarDemo@123',
    role: 'expert',
    desc: '1-on-1 consultation schedule & rooftop assessment reviews',
  },
  {
    label: 'Solar Installation Vendor',
    email: 'vendor@solarconnect.demo',
    password: 'SolarDemo@123',
    role: 'vendor',
    desc: 'Quotations pipeline & 13-stage installation updates',
  },
  {
    label: 'EV Rescue Technician',
    email: 'rescue.agent@solarconnect.demo',
    password: 'SolarDemo@123',
    role: 'rescue_agent',
    desc: 'Roadside SOS dispatch, live GPS & service invoices',
  },
  {
    label: 'Platform Admin',
    email: 'admin@solarconnect.demo',
    password: 'AdminDemo@123',
    role: 'admin',
    desc: 'Verification queues, schemes & platform governance',
  },
];

function resolveDashboardPath(user: User): string {
  if (user.roles && user.roles.length > 1) {
    const savedRole = localStorage.getItem(`solarconnect_last_role_${user.id}`) as UserRole | null;
    if (savedRole && user.roles.includes(savedRole)) {
      return resolveDefaultDashboardPath(savedRole);
    }
    return '/workspaces';
  }
  return resolveDefaultDashboardPath(user.primary_role);
}

export const AuthPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const initialMode = searchParams.get('mode') === 'register' ? 'register' : 'login';

  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('Bengaluru');
  const [stateName, setStateName] = useState('Karnataka');
  const [primaryRole, setPrimaryRole] = useState<Exclude<UserRole, 'admin'>>('customer');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const { login, register } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const user =
        mode === 'login'
          ? await login({ email, password })
          : await register({
              full_name: fullName,
              email,
              password,
              phone: phone || undefined,
              city,
              state: stateName,
              primary_role: primaryRole,
            });
      navigate(resolveDashboardPath(user));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to authenticate right now.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoLogin = async (demoEmail: string, demoPassword: string) => {
    setError(null);
    setSubmitting(true);
    try {
      const user = await login({ email: demoEmail, password: demoPassword });
      navigate(resolveDashboardPath(user));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Demo sign-in failed. Is backend running?');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-canvas">
      <PublicNavbar />
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:px-6 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <Card className="p-7">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-forest-900 text-solar-400">
                  <SunMedium className="h-5 w-5" />
                </div>
                <div>
                  <h1 className="font-display text-2xl font-extrabold text-forest-950">
                    {mode === 'login' ? 'Sign in to SolarConnect' : 'Create your SolarConnect account'}
                  </h1>
                  <p className="text-xs text-slate-500">
                    Access your personalized clean-energy workspace
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-6 grid grid-cols-2 rounded-xl bg-forest-50 p-1">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                }}
                className={`flex items-center justify-center gap-2 rounded-lg py-2 text-sm font-semibold transition-colors ${
                  mode === 'login' ? 'bg-white text-forest-950 shadow-sm' : 'text-slate-600'
                }`}
              >
                <KeyRound className="h-4 w-4" /> Sign in
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError(null);
                }}
                className={`flex items-center justify-center gap-2 rounded-lg py-2 text-sm font-semibold transition-colors ${
                  mode === 'register' ? 'bg-white text-forest-950 shadow-sm' : 'text-slate-600'
                }`}
              >
                <UserPlus className="h-4 w-4" /> Register
              </button>
            </div>

            {error && (
              <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              {mode === 'register' && (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">Full Name</label>
                    <input
                      type="text"
                      required
                      minLength={2}
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="e.g., Ananya Rao"
                      className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-forest-700 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700">Account Role</label>
                    <select
                      value={primaryRole}
                      onChange={(e) =>
                        setPrimaryRole(e.target.value as Exclude<UserRole, 'admin'>)
                      }
                      className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm focus:border-forest-700 focus:outline-none"
                    >
                      <option value="customer">Homeowner / EV Driver</option>
                      <option value="ev_owner">EV Owner</option>
                      <option value="ev_host">Private EV Charger Host</option>
                      <option value="rescue_agent">EV Rescue Service Agent</option>
                      <option value="expert">Solar Energy Consultant</option>
                      <option value="vendor">Solar Installation Vendor</option>
                    </select>
                  </div>
                </>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700">Email Address</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-forest-700 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">Password</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
                  className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-forest-700 focus:outline-none"
                />
              </div>

              {mode === 'register' && (
                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">Phone</label>
                    <input
                      type="text"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 98..."
                      className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-forest-700 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">City</label>
                    <input
                      type="text"
                      required
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-forest-700 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">State</label>
                    <input
                      type="text"
                      required
                      value={stateName}
                      onChange={(e) => setStateName(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-forest-700 focus:outline-none"
                    />
                  </div>
                </div>
              )}

              <Button type="submit" size="lg" className="w-full" disabled={submitting}>
                {submitting
                  ? 'Authenticating...'
                  : mode === 'login'
                    ? 'Sign in to Dashboard'
                    : 'Create Account'}
              </Button>
            </form>
          </Card>
        </div>

        {/* Instant Demo Accounts Panel */}
        <div className="lg:col-span-5">
          <Card className="bg-forest-950 p-6 text-white">
            <div className="flex items-center gap-2 text-solar-400">
              <Sparkles className="h-4 w-4" />
              <span className="text-xs font-bold uppercase tracking-wider">Quick Role Explorer</span>
            </div>
            <h2 className="mt-2 font-display text-xl font-bold">Instant Demo Sign-In</h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-300">
              Test every separate role dashboard with pre-seeded demo accounts.
            </p>

            <div className="mt-5 space-y-2.5">
              {DEMO_USERS.map((demo) => (
                <button
                  key={demo.email}
                  type="button"
                  disabled={submitting}
                  onClick={() => handleDemoLogin(demo.email, demo.password)}
                  className="w-full rounded-xl border border-white/10 bg-white/5 p-3.5 text-left transition-colors hover:border-solar-400/50 hover:bg-white/10"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-white">{demo.label}</span>
                    <Badge tone="solar">{demo.role.replace('_', ' ')}</Badge>
                  </div>
                  <p className="mt-1 text-xs text-slate-300">{demo.desc}</p>
                </button>
              ))}
            </div>

            <div className="mt-5 flex items-center gap-2 rounded-xl bg-white/5 px-3.5 py-2.5 text-[11px] text-slate-300">
              <ShieldCheck className="h-4 w-4 shrink-0 text-solar-400" />
              JWT access tokens + rotating refresh tokens are verified server-side.
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
};

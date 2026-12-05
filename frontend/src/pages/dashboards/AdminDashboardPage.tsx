import React, { useEffect, useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  PlugZap,
  ShieldCheck,
  Siren,
  Store,
  Users,
} from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { Badge, Button, Card, StatCard } from '../../components/ui/Primitives';
import { ecosystemApi } from '../../services/ecosystemApi';
import { rescueApi } from '../../services/rescueApi';

export const AdminDashboardPage: React.FC = () => {
  const [stats, setStats] = useState<{
    total_users: number;
    verified_experts: number;
    verified_vendors: number;
    ev_chargers: number;
    ev_bookings: number;
    consultations: number;
  } | null>(null);

  const [rescueOverview, setRescueOverview] = useState<{
    total_agents: number;
    verified_agents: number;
    pending_verification: number;
    online_agents: number;
    active_requests: number;
    completed_jobs: number;
    cancelled_jobs: number;
    total_transaction_value_inr: number;
    platform_commissions_inr: number;
    agent_payouts_inr: number;
  } | null>(null);

  const [agents, setAgents] = useState<
    Array<{
      id: string;
      full_name: string;
      email: string;
      headline: string;
      service_city: string;
      service_radius_km: number;
      verification_status: string;
      is_online: boolean;
      total_jobs: number;
      documents: Array<{ id: string; doc_type: string; doc_number: string; status: string }>;
    }>
  >([]);

  const [disputes, setDisputes] = useState<
    Array<{ id: string; request_id: string; reason: string; status: string; refund_amount_inr: number }>
  >([]);

  const [rescueRequests, setRescueRequests] = useState<
    Array<{
      id: string;
      customer_name: string;
      category_slug: string;
      vehicle_type: string;
      vehicle_brand: string;
      status: string;
      estimated_fee_inr: number;
      hazard_flagged: boolean;
      latitude: number;
      longitude: number;
    }>
  >([]);

  const [commissionPct, setCommissionPct] = useState(15);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadAdminData = async () => {
    ecosystemApi.getAdminOverview().then(setStats).catch(() => {});
    rescueApi.getAdminOverview().then(setRescueOverview).catch(() => {});
    rescueApi.listAdminAgents().then(setAgents).catch(() => {});
    rescueApi.listAdminRequests().then(setRescueRequests).catch(() => {});
    rescueApi.listAdminDisputes().then(setDisputes).catch(() => {});
  };

  useEffect(() => {
    void loadAdminData();
  }, []);

  const handleVerifyAgent = async (
    agentId: string,
    status: 'approved' | 'rejected' | 'suspended',
  ) => {
    try {
      await rescueApi.verifyAdminAgent(agentId, { verification_status: status });
      setFeedback(`Agent status updated to "${status}".`);
      void loadAdminData();
    } catch {
      setFeedback('Could not update agent verification.');
    }
  };

  return (
    <DashboardLayout
      title="Platform Governance Console"
      subtitle="Verify EV Rescue agents, manage commissions & disputes, and monitor platform operations"
    >
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard
          label="Registered Users"
          value={`${stats?.total_users ?? '—'}`}
          hint="Multi-role RBAC accounts"
          icon={<Users className="h-5 w-5" />}
        />
        <StatCard
          label="Verified Experts"
          value={`${stats?.verified_experts ?? '—'}`}
          hint={`${stats?.consultations ?? 0} total consultations`}
          icon={<CalendarClock className="h-5 w-5" />}
        />
        <StatCard
          label="Verified Vendors"
          value={`${stats?.verified_vendors ?? '—'}`}
          hint="MNRE-empanelled installers"
          icon={<Store className="h-5 w-5" />}
        />
        <StatCard
          label="Listed EV Chargers"
          value={`${stats?.ev_chargers ?? '—'}`}
          hint={`${stats?.ev_bookings ?? 0} marketplace bookings`}
          icon={<PlugZap className="h-5 w-5" />}
        />
        <StatCard
          label="EV Rescue Agents"
          value={`${rescueOverview?.verified_agents ?? 0} / ${rescueOverview?.total_agents ?? 0}`}
          hint={`${rescueOverview?.pending_verification ?? 0} pending • ${rescueOverview?.online_agents ?? 0} online`}
          icon={<Siren className="h-5 w-5" />}
        />
        <StatCard
          label="Rescue Commissions"
          value={`₹${rescueOverview?.platform_commissions_inr ?? 0}`}
          hint={`TX Volume ₹${rescueOverview?.total_transaction_value_inr ?? 0}`}
          icon={<ShieldCheck className="h-5 w-5" />}
        />
      </div>

      {feedback && (
        <div className="mt-5 flex items-center gap-2 rounded-xl bg-forest-50 px-4 py-2.5 text-sm font-medium text-forest-900">
          <CheckCircle2 className="h-4 w-4 text-forest-700" /> {feedback}
        </div>
      )}

      {/* EV Rescue Verification Queue */}
      <Card className="mt-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <Badge tone="solar">EV Rescue Governance</Badge>
            <h2 className="mt-2 font-display text-lg font-bold text-forest-950">
              Service Agent Verification &amp; Status Queue
            </h2>
          </div>
          <div className="text-xs text-slate-500">
            Active SOS: <strong>{rescueOverview?.active_requests ?? 0}</strong> • Completed:{' '}
            <strong>{rescueOverview?.completed_jobs ?? 0}</strong> • Cancelled:{' '}
            <strong>{rescueOverview?.cancelled_jobs ?? 0}</strong>
          </div>
        </div>

        <div className="mt-4 space-y-3">
          {agents.map((ag) => (
            <div
              key={ag.id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 p-4 text-xs"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-display text-sm font-bold text-forest-950">
                    {ag.full_name}
                  </span>
                  <Badge
                    tone={
                      ag.verification_status === 'approved'
                        ? 'solar'
                        : ag.verification_status === 'pending'
                          ? 'amber'
                          : 'rose'
                    }
                  >
                    {ag.verification_status}
                  </Badge>
                </div>
                <p className="mt-1 text-slate-600">
                  {ag.headline} • {ag.service_city} ({ag.service_radius_km} km)
                </p>
                <p className="mt-1 text-slate-500">
                  Docs: {ag.documents.map((d) => `${d.doc_type}:${d.doc_number}`).join(', ') || 'None'}
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                {ag.verification_status !== 'approved' && (
                  <Button size="sm" onClick={() => handleVerifyAgent(ag.id, 'approved')}>
                    Approve
                  </Button>
                )}
                {ag.verification_status === 'pending' && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleVerifyAgent(ag.id, 'rejected')}
                  >
                    Reject
                  </Button>
                )}
                {ag.verification_status === 'approved' && (
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={() => handleVerifyAgent(ag.id, 'suspended')}
                  >
                    Suspend
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* Live EV Rescue Requests Monitor */}
      <Card className="mt-6">
        <h2 className="font-display text-lg font-bold text-forest-950">
          EV Rescue Requests Monitor ({rescueRequests.length})
        </h2>
        {rescueRequests.length === 0 ? (
          <p className="mt-2 text-xs text-slate-500">No EV Rescue requests recorded yet.</p>
        ) : (
          <div className="mt-3 space-y-2 text-xs">
            {rescueRequests.slice(0, 10).map((r) => (
              <div
                key={r.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 p-3"
              >
                <div>
                  <span className="font-bold text-forest-950">
                    {r.customer_name} • {r.vehicle_brand} ({r.vehicle_type})
                  </span>
                  <p className="text-slate-500">
                    {r.category_slug} • ({r.latitude.toFixed(3)}, {r.longitude.toFixed(3)}) • Est. ₹
                    {r.estimated_fee_inr}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {r.hazard_flagged && <Badge tone="rose">Hazard Flagged</Badge>}
                  <Badge tone="forest">{r.status}</Badge>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Commission Config & Disputes */}
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <h3 className="font-display text-base font-bold text-forest-950">
            Configure Rescue Category Commission (Battery Assistance)
          </h3>
          <div className="mt-3 flex items-center gap-3">
            <input
              type="number"
              min={1}
              max={40}
              value={commissionPct}
              onChange={(e) => setCommissionPct(Number(e.target.value))}
              className="w-28 rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
            <span className="text-xs text-slate-600">% Platform Commission</span>
            <Button
              size="sm"
              onClick={async () => {
                await rescueApi.updateCategoryPricing('battery-assistance', {
                  base_inspection_fee_inr: 100,
                  travel_fee_per_km_inr: 12,
                  labour_fee_inr: 200,
                  emergency_surcharge_inr: 50,
                  commission_pct: commissionPct,
                  min_charge_inr: 300,
                });
                setFeedback(`Updated battery-assistance commission to ${commissionPct}%.`);
              }}
            >
              Update Rate
            </Button>
          </div>
        </Card>

        <Card>
          <h3 className="font-display text-base font-bold text-forest-950">
            Customer Disputes &amp; Refunds ({disputes.length})
          </h3>
          {disputes.length === 0 ? (
            <p className="mt-2 text-xs text-slate-500">No open EV Rescue disputes.</p>
          ) : (
            <div className="mt-3 space-y-2 text-xs">
              {disputes.map((d) => (
                <div key={d.id} className="flex items-center justify-between rounded-lg border p-3">
                  <div>
                    <p className="font-semibold text-forest-950">{d.reason}</p>
                    <p className="text-slate-500">Status: {d.status}</p>
                  </div>
                  {d.status === 'open' && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={async () => {
                        await rescueApi.resolveAdminDispute(d.id, {
                          status: 'resolved_refund',
                          admin_notes: 'Approved refund via admin console.',
                          refund_amount_inr: 100,
                        });
                        void loadAdminData();
                      }}
                    >
                      Approve ₹100 Refund
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </DashboardLayout>
  );
};

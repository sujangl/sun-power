import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  CalendarClock,
  CheckCircle2,
  PlugZap,
  ShieldCheck,
  Siren,
  Store,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { QuickActionPanel } from '../../components/layout/QuickActionPanel';
import {
  WorkspaceNotificationsSection,
} from '../../components/layout/WorkspaceSharedSections';
import { ROLE_WORKSPACE_CONFIGS } from '../../config/dashboardNav';
import { dashboardApi } from '../../services/dashboardApi';
import { ecosystemApi } from '../../services/ecosystemApi';
import { rescueApi } from '../../services/rescueApi';
import type { AdminDashboardData } from '../../types/dashboard';
import { Badge, Button, Card, StatCard } from '../../components/ui/Primitives';
import { DashboardErrorState } from '../../components/ui/DashboardStates';

export const AdminDashboardPage: React.FC = () => {
  const { section = 'admin-overview' } = useParams<{ section?: string }>();

  const [adminData, setAdminData] = useState<AdminDashboardData | null>(null);
  const [adminError, setAdminError] = useState<string | null>(null);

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
    setAdminError(null);
    dashboardApi
      .getAdmin()
      .then(setAdminData)
      .catch((err) =>
        setAdminError(err instanceof Error ? err.message : 'Unable to fetch full admin governance feed.'),
      );
    ecosystemApi.getAdminOverview().then(setStats).catch(() => {});
    rescueApi.getAdminOverview().then(setRescueOverview).catch(() => {});
    rescueApi.listAdminAgents().then(setAgents).catch(() => {});
    rescueApi.listAdminRequests().then(setRescueRequests).catch(() => {});
    rescueApi.listAdminDisputes().then(setDisputes).catch(() => {});
  };

  useEffect(() => {
    void loadAdminData();
  }, []);

  const config = ROLE_WORKSPACE_CONFIGS.admin;
  const currentNav = config.navItems.find((i) => i.slug === section) || config.navItems[0];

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

  const renderSection = () => {
    switch (section) {
      case 'user-management':
      case 'role-management':
        return (
          <Card>
            <h2 className="font-display text-lg font-bold text-forest-950">{currentNav.label}</h2>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 text-slate-500">
                  <tr>
                    <th className="py-2 pr-3">User</th>
                    <th className="py-2 pr-3">Roles</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(adminData?.users || []).map((u) => (
                    <tr key={u.id}>
                      <td className="py-2.5 pr-3">
                        <p className="font-bold text-forest-950">{u.full_name}</p>
                        <p className="text-slate-500">{u.email}</p>
                      </td>
                      <td className="py-2.5 pr-3">
                        <div className="flex flex-wrap gap-1">
                          {u.roles.map((r) => (
                            <Badge key={r} tone="forest">{r}</Badge>
                          ))}
                        </div>
                      </td>
                      <td className="py-2.5 pr-3">
                        <Badge tone={u.is_active ? 'solar' : 'rose'}>
                          {u.is_active ? 'Active' : 'Suspended'}
                        </Badge>
                      </td>
                      <td className="py-2.5">
                        <div className="flex flex-wrap gap-1.5">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={async () => {
                              await dashboardApi.adminUpdateUser(u.id, { is_active: !u.is_active });
                              setFeedback(`Toggled active state for ${u.full_name}.`);
                              void loadAdminData();
                            }}
                          >
                            {u.is_active ? 'Suspend' : 'Activate'}
                          </Button>
                          {!u.roles.includes('ev_owner') && (
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={async () => {
                                await dashboardApi.adminUpdateUser(u.id, {
                                  roles: [...u.roles, 'ev_owner'],
                                });
                                setFeedback(`Granted ev_owner role to ${u.full_name}.`);
                                void loadAdminData();
                              }}
                            >
                              + EV Owner
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        );

      case 'vendor-verification':
      case 'expert-verification':
      case 'ev-charger-verification':
        return (
          <div className="space-y-6">
            <Card>
              <h2 className="font-display text-lg font-bold text-forest-950">{currentNav.label}</h2>
              <div className="mt-4 space-y-3 text-xs">
                {section === 'vendor-verification' &&
                  (adminData?.vendors || []).map((v) => (
                    <div key={v.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3">
                      <div>
                        <p className="font-bold text-forest-950">{v.company_name}</p>
                        <p className="text-slate-500">{v.city} • ₹{v.price_per_kw_inr}/kW</p>
                      </div>
                      <Button
                        size="sm"
                        variant={v.is_verified ? 'outline' : 'primary'}
                        onClick={async () => {
                          await dashboardApi.adminVerifyVendor(v.id, !v.is_verified);
                          void loadAdminData();
                        }}
                      >
                        {v.is_verified ? 'Revoke Verification' : 'Approve Vendor'}
                      </Button>
                    </div>
                  ))}
                {section === 'expert-verification' &&
                  (adminData?.experts || []).map((e) => (
                    <div key={e.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3">
                      <div>
                        <p className="font-bold text-forest-950">{e.full_name}</p>
                        <p className="text-slate-500">{e.specialty} • {e.city}</p>
                      </div>
                      <Button
                        size="sm"
                        variant={e.is_verified ? 'outline' : 'primary'}
                        onClick={async () => {
                          await dashboardApi.adminVerifyExpert(e.id, !e.is_verified);
                          void loadAdminData();
                        }}
                      >
                        {e.is_verified ? 'Verified (Revoke)' : 'Approve Expert'}
                      </Button>
                    </div>
                  ))}
                {section === 'ev-charger-verification' &&
                  (adminData?.chargers || []).map((c) => (
                    <div key={c.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3">
                      <div>
                        <p className="font-bold text-forest-950">{c.title}</p>
                        <p className="text-slate-500">{c.locality} • {c.connector_type} ({c.power_kw} kW)</p>
                      </div>
                      <Button
                        size="sm"
                        variant={c.is_verified ? 'outline' : 'primary'}
                        onClick={async () => {
                          await dashboardApi.adminVerifyCharger(c.id, !c.is_verified);
                          void loadAdminData();
                        }}
                      >
                        {c.is_verified ? 'Verified (Revoke)' : 'Approve Charger'}
                      </Button>
                    </div>
                  ))}
              </div>
            </Card>
          </div>
        );

      case 'property-assessment-reviews':
      case 'solar-projects':
      case 'installation-monitoring':
      case 'community-management':
      case 'government-scheme-management':
        return (
          <Card>
            <h2 className="font-display text-lg font-bold text-forest-950">{currentNav.label}</h2>
            <div className="mt-4 space-y-3 text-xs">
              {(adminData?.projects || []).map((p) => (
                <div key={p.id} className="flex items-center justify-between rounded-xl border p-3">
                  <div>
                    <p className="font-bold text-forest-950">{p.title} ({p.system_kw} kW)</p>
                    <p className="text-slate-500">Customer: {p.customer_name} • Vendor: {p.vendor_name}</p>
                  </div>
                  <Badge tone="solar">Stage {p.current_stage}/13</Badge>
                </div>
              ))}
              {section === 'community-management' &&
                (adminData?.collectives || []).map((col) => (
                  <div key={col.id} className="flex items-center justify-between rounded-xl border p-3">
                    <div>
                      <p className="font-bold text-forest-950">{col.name}</p>
                      <p className="text-slate-500">{col.locality} • {col.member_count} members</p>
                    </div>
                    <Badge tone="forest">{col.aggregate_kw} kW pooled</Badge>
                  </div>
                ))}
            </div>
          </Card>
        );

      case 'ai-management':
      case 'platform-settings':
        return (
          <Card>
            <h2 className="font-display text-lg font-bold text-forest-950">{currentNav.label}</h2>
            <p className="mt-1 text-xs text-slate-600">
              Live configuration flags persisted in database governance settings.
            </p>
            <div className="mt-4 space-y-3 text-xs">
              <pre className="overflow-x-auto rounded-xl bg-forest-950 p-4 text-solar-200">
                {JSON.stringify(adminData?.configs || {}, null, 2)}
              </pre>
              <Button
                size="sm"
                onClick={async () => {
                  await dashboardApi.adminUpdateSetting(
                    section === 'ai-management' ? 'ai_settings' : 'platform_settings',
                    {
                      ...(adminData?.configs?.[
                        section === 'ai-management' ? 'ai_settings' : 'platform_settings'
                      ] || {}),
                      last_reviewed_at: new Date().toISOString(),
                    },
                  );
                  setFeedback('Updated configuration and wrote audit log.');
                  void loadAdminData();
                }}
              >
                Stamp Governance Review
              </Button>
            </div>
          </Card>
        );

      case 'booking-management':
      case 'payment-management':
      case 'host-payouts':
        return (
          <Card>
            <h2 className="font-display text-lg font-bold text-forest-950">{currentNav.label}</h2>
            <div className="mt-4 space-y-2.5 text-xs">
              {section === 'booking-management' &&
                (adminData?.bookings || []).map((b) => (
                  <div key={b.id} className="flex items-center justify-between rounded-xl border p-3">
                    <span>{b.charger_title} • {b.driver_name} (₹{b.gross_amount_inr})</span>
                    <Badge tone="forest">{b.status}</Badge>
                  </div>
                ))}
              {section === 'payment-management' &&
                (adminData?.payments || []).map((p) => (
                  <div key={p.id} className="flex items-center justify-between rounded-xl border p-3">
                    <span className="font-mono">{p.receipt_number} • ₹{p.amount_inr}</span>
                    <Badge tone="solar">{p.status}</Badge>
                  </div>
                ))}
              {section === 'host-payouts' &&
                (adminData?.payouts || []).map((po) => (
                  <div key={po.id} className="flex items-center justify-between rounded-xl border p-3">
                    <span>₹{po.amount_inr} → {po.upi_or_bank}</span>
                    <Badge tone="amber">{po.status}</Badge>
                  </div>
                ))}
            </div>
          </Card>
        );

      case 'analytics':
      case 'reviews-and-reports':
        return (
          <Card>
            <h2 className="font-display text-lg font-bold text-forest-950">
              Platform Growth &amp; EV Settlement Volume
            </h2>
            <div className="mt-4 h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={adminData?.platform_series || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="ev_tx_inr" fill="#0d3b2e" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        );

      case 'security-and-audit-logs':
        return (
          <Card>
            <h2 className="font-display text-lg font-bold text-forest-950">Security &amp; Audit Logs</h2>
            <div className="mt-4 space-y-2 text-xs">
              {(adminData?.audit_logs || []).map((log) => (
                <div key={log.id} className="flex flex-wrap items-center justify-between rounded-xl border p-3">
                  <div>
                    <span className="font-mono font-bold text-forest-950">{log.action}</span>
                    <p className="text-slate-500">
                      Actor: {log.actor_email} • {log.target_type}:{log.target_id}
                    </p>
                  </div>
                  <Badge tone="slate">{new Date(log.created_at).toLocaleDateString()}</Badge>
                </div>
              ))}
            </div>
          </Card>
        );

      case 'notifications':
        return (
          <WorkspaceNotificationsSection
            notifications={adminData?.notifications || []}
            onRefresh={loadAdminData}
            roleScope="admin"
          />
        );

      case 'refunds-and-disputes':
      default:
        return (
          <div className="space-y-6">
            <QuickActionPanel actions={config.quickActions} />

            {adminError && section !== 'admin-overview' && (
              <DashboardErrorState message={adminError} onRetry={loadAdminData} />
            )}

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <StatCard
                label="Registered Users"
                value={`${adminData?.summary.total_users ?? stats?.total_users ?? '—'}`}
                hint="Multi-role RBAC accounts"
                icon={<Users className="h-5 w-5" />}
              />
              <StatCard
                label="Verified Experts"
                value={`${adminData?.summary.verified_experts ?? stats?.verified_experts ?? '—'}`}
                hint={`${stats?.consultations ?? 0} total consultations`}
                icon={<CalendarClock className="h-5 w-5" />}
              />
              <StatCard
                label="Verified Vendors"
                value={`${adminData?.summary.verified_vendors ?? stats?.verified_vendors ?? '—'}`}
                hint="MNRE-empanelled installers"
                icon={<Store className="h-5 w-5" />}
              />
              <StatCard
                label="Listed EV Chargers"
                value={`${adminData?.summary.verified_chargers ?? stats?.ev_chargers ?? '—'}`}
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

            {/* EV Rescue Verification Queue (preserved cleanly) */}
            <Card>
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

            {/* Live EV Rescue Requests Monitor (preserved cleanly) */}
            <Card>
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
            <div className="grid gap-6 lg:grid-cols-2">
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
          </div>
        );
    }
  };

  return (
    <DashboardLayout
      role="admin"
      title="Platform Governance Console"
      subtitle="Manage users, role verifications, commissions, audit logs & EV Rescue operations"
      sectionLabel={currentNav.label}
      badges={{
        verifications: adminData?.summary.pending_verifications ?? 0,
        notifications: adminData?.summary.unread_notifications ?? 0,
      }}
    >
      {feedback && (
        <div className="mb-4 flex items-center gap-2 rounded-xl bg-forest-50 px-4 py-2.5 text-sm font-medium text-forest-900">
          <CheckCircle2 className="h-4 w-4 text-forest-700" /> {feedback}
        </div>
      )}
      {renderSection()}
    </DashboardLayout>
  );
};

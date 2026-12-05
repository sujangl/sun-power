import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { CheckCircle2, FileText, Package, Plus, Store, Trash2, Wrench } from 'lucide-react';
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
  WorkspaceSettingsSection,
  WorkspaceSupportSection,
} from '../../components/layout/WorkspaceSharedSections';
import { ROLE_WORKSPACE_CONFIGS } from '../../config/dashboardNav';
import { dashboardApi } from '../../services/dashboardApi';
import {
  ecosystemApi,
  type InstallationProject,
  type QuotationItem,
} from '../../services/ecosystemApi';
import type { VendorDashboardData } from '../../types/dashboard';
import { Badge, Button, Card, StatCard } from '../../components/ui/Primitives';
import {
  DashboardEmptyState,
  DashboardErrorState,
  DashboardSkeleton,
} from '../../components/ui/DashboardStates';

export const VendorDashboardPage: React.FC = () => {
  const { section = 'business-overview' } = useParams<{ section?: string }>();
  const [data, setData] = useState<VendorDashboardData | null>(null);
  const [quotations, setQuotations] = useState<QuotationItem[]>([]);
  const [projects, setProjects] = useState<InstallationProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [quoteAmounts, setQuoteAmounts] = useState<Record<string, string>>({});
  const [inverterBrands, setInverterBrands] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<string | null>(null);

  // Catalog form
  const [itemName, setItemName] = useState('');
  const [itemBrand, setItemBrand] = useState('Waaree');
  const [itemKw, setItemKw] = useState(3);
  const [itemPrice, setItemPrice] = useState(160000);

  // Company profile form
  const [companyCity, setCompanyCity] = useState('Bengaluru');
  const [pricePerKw, setPricePerKw] = useState(53500);

  const loadVendorData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [dash, qList, pList] = await Promise.all([
        dashboardApi.getVendor(),
        ecosystemApi.listQuotations().catch(() => []),
        ecosystemApi.listInstallations().catch(() => []),
      ]);
      setData(dash);
      setQuotations(qList);
      setProjects(pList);
      if (dash.vendor_profile) {
        setCompanyCity(dash.vendor_profile.city);
        setPricePerKw(dash.vendor_profile.price_per_kw_inr);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load vendor workspace.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadVendorData();
  }, []);

  const config = ROLE_WORKSPACE_CONFIGS.vendor;
  const currentNav = config.navItems.find((i) => i.slug === section) || config.navItems[0];

  const handleSubmitQuote = async (quoteId: string) => {
    const amt = Number(quoteAmounts[quoteId] || 180000);
    const inv = inverterBrands[quoteId] || 'Growatt Hybrid 3.6kW';
    try {
      const updated = await ecosystemApi.respondQuotation(quoteId, {
        quoted_total_inr: amt,
        inverter_brand: inv,
      });
      setQuotations((prev) => prev.map((q) => (q.id === quoteId ? updated : q)));
      setFeedback(`Submitted quotation ₹${amt.toLocaleString('en-IN')} (${inv}).`);
    } catch {
      setFeedback('Could not submit quotation.');
    }
  };

  const handleAdvanceStage = async (project: InstallationProject) => {
    const nextStage = Math.min(13, project.current_stage + 1);
    try {
      const updated = await ecosystemApi.updateInstallationStage(project.id, {
        current_stage: nextStage,
        stage_notes: `Advanced to stage ${nextStage} by vendor.`,
      });
      setProjects((prev) => prev.map((p) => (p.id === project.id ? updated : p)));
      setFeedback(`Updated "${updated.title}" to Stage ${updated.current_stage}/13.`);
    } catch {
      setFeedback('Could not update installation stage.');
    }
  };

  const handleAddCatalogItem = async (
    e: React.FormEvent,
    itemType: 'product' | 'package',
  ) => {
    e.preventDefault();
    try {
      await dashboardApi.addVendorCatalogItem({
        item_type: itemType,
        name: itemName,
        brand: itemBrand,
        capacity_kw: itemKw,
        price_inr: itemPrice,
        warranty_years: 25,
        specs_summary: 'MNRE DCR compliant solar equipment',
      });
      setItemName('');
      setFeedback(`Added ${itemType} to catalog.`);
      void loadVendorData();
    } catch {
      setFeedback('Could not add catalog item.');
    }
  };

  const renderSection = () => {
    if (loading) return <DashboardSkeleton />;
    if (error || !data) {
      return <DashboardErrorState message={error || 'Unable to load data.'} onRetry={loadVendorData} />;
    }

    const s = data.summary;

    switch (section) {
      case 'company-profile':
      case 'service-areas':
        return (
          <Card>
            <h2 className="font-display text-lg font-bold text-forest-950">
              Company Profile &amp; Service Areas
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              {data.vendor_profile?.company_name || 'Vendor Profile'} • MNRE{' '}
              {data.vendor_profile?.mnre_empanelled ? 'Empanelled' : 'Standard'}
            </p>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Primary Service City</label>
                <input
                  type="text"
                  value={companyCity}
                  onChange={(e) => setCompanyCity(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Benchmark ₹/kW</label>
                <input
                  type="number"
                  value={pricePerKw}
                  onChange={(e) => setPricePerKw(Number(e.target.value))}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <Button
              size="sm"
              className="mt-4"
              onClick={async () => {
                await dashboardApi.updateVendorProfile({
                  city: companyCity,
                  price_per_kw_inr: pricePerKw,
                });
                setFeedback('Updated vendor profile & pricing.');
                void loadVendorData();
              }}
            >
              Save Profile
            </Button>
          </Card>
        );

      case 'verification-status':
        return (
          <Card>
            <h2 className="font-display text-lg font-bold text-forest-950">MNRE Verification Status</h2>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-xl bg-forest-50 p-4">
              <div>
                <p className="font-bold text-forest-950">{data.vendor_profile?.company_name}</p>
                <p className="text-xs text-slate-600">
                  Brands: {data.vendor_profile?.panel_brands.join(', ')}
                </p>
              </div>
              <Badge tone={data.vendor_profile?.is_verified ? 'solar' : 'amber'}>
                {s.verification_status}
              </Badge>
            </div>
          </Card>
        );

      case 'product-catalogue':
      case 'installation-packages': {
        const itemType: 'product' | 'package' =
          section === 'installation-packages' ? 'package' : 'product';
        const filtered = data.catalog_items.filter((i) => i.item_type === itemType);
        return (
          <div className="grid gap-6 lg:grid-cols-12">
            <Card className="lg:col-span-5">
              <h2 className="font-display text-lg font-bold text-forest-950">
                Add {itemType === 'package' ? 'Installation Package' : 'Product SKU'}
              </h2>
              <form onSubmit={(e) => handleAddCatalogItem(e, itemType)} className="mt-4 space-y-3 text-xs">
                <input
                  type="text"
                  required
                  value={itemName}
                  onChange={(e) => setItemName(e.target.value)}
                  placeholder={itemType === 'package' ? 'e.g., 4 kW Hybrid Home Kit' : 'e.g., 550Wp TOPCon Panel'}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  required
                  value={itemBrand}
                  onChange={(e) => setItemBrand(e.target.value)}
                  placeholder="Brand"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="number"
                    step="0.1"
                    value={itemKw}
                    onChange={(e) => setItemKw(Number(e.target.value))}
                    className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                  <input
                    type="number"
                    value={itemPrice}
                    onChange={(e) => setItemPrice(Number(e.target.value))}
                    className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <Button type="submit">
                  <Plus className="h-4 w-4" /> Save Item
                </Button>
              </form>
            </Card>
            <Card className="lg:col-span-7">
              <h2 className="font-display text-lg font-bold text-forest-950">
                {itemType === 'package' ? 'Installation Packages' : 'Product Catalogue'} ({filtered.length})
              </h2>
              {filtered.length === 0 ? (
                <div className="mt-4">
                  <DashboardEmptyState
                    title={`No ${itemType}s listed`}
                    description="Add hardware SKUs or turnkey EPC packages for homeowner quotes."
                  />
                </div>
              ) : (
                <div className="mt-4 space-y-2.5">
                  {filtered.map((item) => (
                    <div key={item.id} className="flex items-center justify-between rounded-xl border border-slate-200 p-3 text-xs">
                      <div>
                        <p className="font-bold text-forest-950">{item.name}</p>
                        <p className="text-slate-500">
                          {item.brand} • {item.capacity_kw} kW • ₹{item.price_inr.toLocaleString('en-IN')}
                        </p>
                      </div>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={async () => {
                          await dashboardApi.deleteVendorCatalogItem(item.id);
                          void loadVendorData();
                        }}
                      >
                        <Trash2 className="h-4 w-4 text-rose-600" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        );
      }

      case 'customer-leads':
      case 'quotation-requests':
      case 'create-quotation':
        return (
          <Card>
            <h2 className="font-display text-lg font-bold text-forest-950">
              Customer Leads &amp; Quotation Requests
            </h2>
            {quotations.length === 0 ? (
              <div className="mt-4">
                <DashboardEmptyState
                  title="No quotation requests yet"
                  description="Customer quotation inquiries from the Solar Marketplace appear here."
                />
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                {quotations.map((q) => (
                  <div key={q.id} className="rounded-xl border border-slate-200 p-4 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-forest-950">
                        {q.customer_name} • {q.system_kw} kW
                      </span>
                      <Badge tone={q.status === 'quoted' ? 'solar' : 'amber'}>{q.status}</Badge>
                    </div>
                    {q.notes && <p className="mt-1 text-slate-500">{q.notes}</p>}
                    {q.status === 'requested' ? (
                      <div className="mt-3 flex flex-wrap gap-2">
                        <input
                          type="number"
                          placeholder="Total ₹ (e.g. 185000)"
                          value={quoteAmounts[q.id] || ''}
                          onChange={(e) =>
                            setQuoteAmounts((prev) => ({ ...prev, [q.id]: e.target.value }))
                          }
                          className="w-36 rounded-lg border border-slate-200 px-2.5 py-1.5"
                        />
                        <input
                          type="text"
                          placeholder="Inverter brand"
                          value={inverterBrands[q.id] || ''}
                          onChange={(e) =>
                            setInverterBrands((prev) => ({ ...prev, [q.id]: e.target.value }))
                          }
                          className="flex-1 rounded-lg border border-slate-200 px-2.5 py-1.5"
                        />
                        <Button size="sm" onClick={() => handleSubmitQuote(q.id)}>
                          Send Quote
                        </Button>
                      </div>
                    ) : (
                      <p className="mt-2 font-semibold text-forest-800">
                        Quoted ₹{q.quoted_total_inr?.toLocaleString('en-IN')} ({q.inverter_brand})
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </Card>
        );

      case 'active-projects':
      case 'installation-schedule':
      case 'installation-progress':
      case 'customer-messages':
        return (
          <Card>
            <h2 className="font-display text-lg font-bold text-forest-950">
              {currentNav.label} — 13-Stage Projects
            </h2>
            {projects.length === 0 ? (
              <div className="mt-4">
                <DashboardEmptyState
                  title="No active installation projects"
                  description="Approved customer contracts advance across all 13 DISCOM & installation stages here."
                />
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                {projects.map((p) => (
                  <div key={p.id} className="rounded-xl border border-slate-200 p-4 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-forest-950">
                        {p.title} ({p.system_kw} kW)
                      </span>
                      <Badge tone="solar">Stage {p.current_stage}/13</Badge>
                    </div>
                    <p className="mt-1 font-semibold text-forest-800">{p.stage_name}</p>
                    <p className="mt-1 text-slate-500">Customer: {p.customer_name}</p>
                    {p.current_stage < 13 && (
                      <Button size="sm" className="mt-3" onClick={() => handleAdvanceStage(p)}>
                        Advance to Stage {p.current_stage + 1}
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </Card>
        );

      case 'revenue-and-payments':
      case 'analytics':
      case 'reviews-and-ratings':
        return (
          <Card>
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-forest-950">
                Vendor Revenue &amp; Pipeline Analytics
              </h2>
              {data.revenue_is_simulated && <Badge tone="amber">Includes Demo Baseline</Badge>}
            </div>
            <div className="mt-4 h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.revenue_series}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="revenue_k" fill="#0d3b2e" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        );

      case 'support':
        return <WorkspaceSupportSection roleScope="vendor" />;

      case 'settings':
        return <WorkspaceSettingsSection />;

      default:
        return (
          <div className="space-y-6">
            <QuickActionPanel actions={config.quickActions} />

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard
                label="Verification Status"
                value={s.verification_status}
                hint="Active in Vendor Marketplace"
                icon={<Store className="h-5 w-5" />}
              />
              <StatCard
                label="Open Quotations"
                value={`${s.open_quotations}`}
                hint={`${s.total_quotations} total inquiries`}
                icon={<FileText className="h-5 w-5" />}
              />
              <StatCard
                label="Active Installations"
                value={`${s.active_projects}`}
                hint="13-stage lifecycle tracking"
                icon={<Wrench className="h-5 w-5" />}
              />
              <StatCard
                label="Catalog & Packages"
                value={`${s.catalog_count}`}
                hint={`Pipeline ₹${s.pipeline_value_inr.toLocaleString('en-IN')}`}
                icon={<Package className="h-5 w-5" />}
              />
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              <Card>
                <h2 className="font-display text-lg font-bold text-forest-950">Quotation Requests</h2>
                {quotations.length === 0 ? (
                  <p className="mt-3 text-sm text-slate-500">No incoming quotation requests yet.</p>
                ) : (
                  <div className="mt-4 space-y-3">
                    {quotations.map((q) => (
                      <div key={q.id} className="rounded-xl border border-slate-200 p-4 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-forest-950">
                            {q.customer_name} • {q.system_kw} kW
                          </span>
                          <Badge tone={q.status === 'quoted' ? 'solar' : 'amber'}>{q.status}</Badge>
                        </div>
                        {q.status === 'requested' ? (
                          <div className="mt-3 flex flex-wrap gap-2">
                            <input
                              type="number"
                              placeholder="Total ₹ (e.g. 185000)"
                              value={quoteAmounts[q.id] || ''}
                              onChange={(e) =>
                                setQuoteAmounts((prev) => ({ ...prev, [q.id]: e.target.value }))
                              }
                              className="w-36 rounded-lg border border-slate-200 px-2.5 py-1.5"
                            />
                            <Button size="sm" onClick={() => handleSubmitQuote(q.id)}>
                              Send Quote
                            </Button>
                          </div>
                        ) : (
                          <p className="mt-2 font-semibold text-forest-800">
                            Quoted ₹{q.quoted_total_inr?.toLocaleString('en-IN')} ({q.inverter_brand})
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </Card>

              <Card>
                <h2 className="font-display text-lg font-bold text-forest-950">
                  13-Stage Installation Projects
                </h2>
                {projects.length === 0 ? (
                  <p className="mt-3 text-sm text-slate-500">No active installation projects.</p>
                ) : (
                  <div className="mt-4 space-y-3">
                    {projects.map((p) => (
                      <div key={p.id} className="rounded-xl border border-slate-200 p-4 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-forest-950">
                            {p.title} ({p.system_kw} kW)
                          </span>
                          <Badge tone="solar">Stage {p.current_stage}/13</Badge>
                        </div>
                        <p className="mt-1 font-semibold text-forest-800">{p.stage_name}</p>
                        {p.current_stage < 13 && (
                          <Button size="sm" className="mt-3" onClick={() => handleAdvanceStage(p)}>
                            Advance to Stage {p.current_stage + 1}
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
      role="vendor"
      title="Solar Vendor Console"
      subtitle="Respond to customer quotation requests, manage catalog SKUs, and advance installations"
      sectionLabel={currentNav.label}
      badges={{ quotations: quotations.filter((q) => q.status === 'requested').length }}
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

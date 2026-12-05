import React, { useEffect, useState } from 'react';
import { CheckCircle2, FileText, Store, Wrench } from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { Badge, Button, Card, StatCard } from '../../components/ui/Primitives';
import {
  ecosystemApi,
  type InstallationProject,
  type QuotationItem,
} from '../../services/ecosystemApi';

export const VendorDashboardPage: React.FC = () => {
  const [quotations, setQuotations] = useState<QuotationItem[]>([]);
  const [projects, setProjects] = useState<InstallationProject[]>([]);
  const [quoteAmounts, setQuoteAmounts] = useState<Record<string, string>>({});
  const [inverterBrands, setInverterBrands] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    ecosystemApi.listQuotations().then(setQuotations).catch(() => {});
    ecosystemApi.listInstallations().then(setProjects).catch(() => {});
  }, []);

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

  return (
    <DashboardLayout
      title="Solar Vendor Console"
      subtitle="Respond to customer quotation requests and update 13-stage installation progress"
    >
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Verification Status"
          value="MNRE Verified"
          hint="Active in Vendor Marketplace"
          icon={<Store className="h-5 w-5" />}
        />
        <StatCard
          label="Open Quotations"
          value={`${quotations.length}`}
          hint={`${quotations.filter((q) => q.status === 'requested').length} awaiting response`}
          icon={<FileText className="h-5 w-5" />}
        />
        <StatCard
          label="Active Installations"
          value={`${projects.length}`}
          hint="13-stage lifecycle tracking"
          icon={<Wrench className="h-5 w-5" />}
        />
      </div>

      {feedback && (
        <div className="mt-4 flex items-center gap-2 rounded-xl bg-forest-50 px-4 py-2.5 text-sm font-medium text-forest-900">
          <CheckCircle2 className="h-4 w-4 text-forest-700" /> {feedback}
        </div>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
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
                  <p className="mt-1 text-slate-500">Customer: {p.customer_name}</p>
                  {p.current_stage < 13 && (
                    <Button
                      size="sm"
                      className="mt-3"
                      onClick={() => handleAdvanceStage(p)}
                    >
                      Advance to Stage {p.current_stage + 1}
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

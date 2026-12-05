import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Award, CheckCircle2, FileText, Star, Store } from 'lucide-react';
import { PublicNavbar } from '../components/layout/PublicNavbar';
import { Footer } from '../components/layout/Footer';
import { Badge, Button, Card, Input } from '../components/ui/Primitives';
import { useAuth } from '../contexts/AuthContext';
import {
  ecosystemApi,
  FALLBACK_VENDORS,
  type QuotationItem,
  type VendorProfile,
} from '../services/ecosystemApi';

export const VendorsPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [vendors, setVendors] = useState<VendorProfile[]>(FALLBACK_VENDORS);
  const [quotations, setQuotations] = useState<QuotationItem[]>([]);
  const [systemKw, setSystemKw] = useState(3.5);
  const [notes, setNotes] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    ecosystemApi
      .listVendors()
      .then((list) => {
        if (list.length > 0) setVendors(list);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!user) return;
    ecosystemApi.listQuotations().then(setQuotations).catch(() => {});
  }, [user]);

  const handleRequestQuote = async (vendorId: string) => {
    if (!user) {
      navigate('/auth');
      return;
    }
    try {
      const created = await ecosystemApi.requestQuotation({
        vendor_id: vendorId,
        system_kw: systemKw,
        notes: notes || undefined,
      });
      setQuotations((prev) => [created, ...prev]);
      setFeedback(`Quotation request sent to ${created.vendor_name} for ${created.system_kw} kW.`);
    } catch {
      setFeedback('Could not submit quotation request.');
    }
  };

  return (
    <div className="min-h-screen bg-canvas">
      <PublicNavbar />
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <Badge tone="solar">
          <Store className="h-3.5 w-3.5" /> Certified Solar EPC Partners
        </Badge>
        <h1 className="mt-3 font-display text-3xl font-extrabold text-forest-950">
          Verified Solar Vendors &amp; Quotation Comparison
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-slate-600">
          Request itemized quotes from MNRE-empanelled installers and compare inverter warranties
          and turnkey pricing side by side.
        </p>

        <Card className="mt-6 flex flex-wrap items-center gap-4 p-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700">Target Size (kW)</label>
            <Input
              type="number"
              step={0.5}
              min={1}
              max={100}
              value={systemKw}
              onChange={(e) => setSystemKw(Number(e.target.value))}
              className="mt-1 w-32 font-mono"
            />
          </div>
          <div className="min-w-[240px] flex-1">
            <label className="block text-xs font-semibold text-slate-700">
              Installation Requirements Note
            </label>
            <Input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Elevated GI structure, net-metering included"
              className="mt-1"
            />
          </div>
        </Card>

        {feedback && (
          <div className="mt-4 flex items-center gap-2 rounded-xl bg-forest-50 px-4 py-3 text-sm font-medium text-forest-900">
            <CheckCircle2 className="h-4 w-4 text-forest-700" /> {feedback}
          </div>
        )}

        <div className="mt-6 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {vendors.map((v, idx) => (
            <motion.div
              key={v.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.18, delay: Math.min(idx * 0.04, 0.2) }}
            >
            <Card className="flex h-full flex-col justify-between hover:-translate-y-0.5 hover:border-[#FFC857]/35">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h2 className="font-display text-lg font-bold text-forest-950">
                    {v.company_name}
                  </h2>
                  <Badge tone="solar">
                    <Star className="h-3 w-3 fill-current" /> {v.rating_avg}
                  </Badge>
                </div>
                <p className="mt-1 text-xs text-slate-600">
                  {v.city}, {v.state} • {v.warranty_years}-year performance warranty
                </p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {v.mnre_empanelled && (
                    <Badge tone="forest">
                      <Award className="h-3 w-3" /> MNRE Empanelled
                    </Badge>
                  )}
                  {v.panel_brands.map((brand) => (
                    <Badge key={brand} tone="slate">
                      {brand}
                    </Badge>
                  ))}
                </div>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
                <div>
                  <p className="text-[11px] uppercase text-slate-400">Benchmark Rate</p>
                  <p className="tabular-metric font-mono text-lg font-bold text-forest-950">
                    ₹{v.price_per_kw_inr.toLocaleString('en-IN')}/kW
                  </p>
                </div>
                <Button onClick={() => handleRequestQuote(v.id)}>Request Quote</Button>
              </div>
            </Card>
            </motion.div>
          ))}
        </div>

        {user && quotations.length > 0 && (
          <Card className="mt-10">
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-forest-800" />
              <h2 className="font-display text-xl font-bold text-forest-950">
                Your Quotations Pipeline
              </h2>
            </div>
            <div className="mt-4 space-y-3">
              {quotations.map((q) => (
                <div
                  key={q.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-4 text-sm"
                >
                  <div>
                    <p className="font-bold text-forest-950">
                      {q.vendor_name} — {q.system_kw} kW
                    </p>
                    <p className="text-xs text-slate-600">
                      {q.inverter_brand ? `Inverter: ${q.inverter_brand}` : q.notes || 'Standard quote'}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    {q.quoted_total_inr && (
                      <span className="font-display text-base font-extrabold text-forest-900">
                        ₹{q.quoted_total_inr.toLocaleString('en-IN')}
                      </span>
                    )}
                    <Badge tone={q.status === 'quoted' ? 'solar' : 'amber'}>{q.status}</Badge>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        )}
      </div>
      <Footer />
    </div>
  );
};

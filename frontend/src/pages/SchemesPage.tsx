import React, { useEffect, useState } from 'react';
import { Award, CheckCircle2, ExternalLink } from 'lucide-react';
import { motion } from 'framer-motion';
import { PublicNavbar } from '../components/layout/PublicNavbar';
import { Footer } from '../components/layout/Footer';
import { Badge, Button, Card, Input, Select } from '../components/ui/Primitives';
import { ecosystemApi, FALLBACK_SCHEMES, type SolarScheme } from '../services/ecosystemApi';

export const SchemesPage: React.FC = () => {
  const [schemes, setSchemes] = useState<SolarScheme[]>(FALLBACK_SCHEMES);
  const [propertyType, setPropertyType] = useState('residential');
  const [systemKw, setSystemKw] = useState(3);
  const [eligibilityNotes, setEligibilityNotes] = useState<string | null>(null);

  useEffect(() => {
    ecosystemApi
      .listSchemes()
      .then((list) => {
        if (list.length > 0) setSchemes(list);
      })
      .catch(() => {});
  }, []);

  const handleCheck = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await ecosystemApi.checkEligibility({
        property_type: propertyType,
        system_kw: systemKw,
        state: 'Karnataka',
      });
      setEligibilityNotes(res.notes);
    } catch {
      const est =
        propertyType === 'residential'
          ? systemKw <= 2
            ? systemKw * 30000
            : systemKw <= 3
              ? 60000 + (systemKw - 2) * 18000
              : 78000
          : 0;
      setEligibilityNotes(
        est > 0
          ? `Estimated PM Surya Ghar central subsidy: ₹${est.toLocaleString('en-IN')}.`
          : 'Commercial properties are not eligible for PM Surya Ghar residential subsidy.',
      );
    }
  };

  return (
    <div className="min-h-screen bg-canvas">
      <PublicNavbar />
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="border-b border-slate-200/80 pb-6">
          <Badge tone="solar">
            <Award className="h-3.5 w-3.5" /> Central &amp; State Incentives
          </Badge>
          <h1 className="mt-3 font-display text-3xl font-extrabold tracking-tight text-forest-950">
            Government Solar Schemes &amp; Eligibility Check
          </h1>
        </div>

        <Card className="mt-6">
          <h2 className="font-display text-lg font-bold text-forest-950">
            Quick Subsidy Eligibility Checker
          </h2>
          <form onSubmit={handleCheck} className="mt-4 flex flex-wrap items-end gap-4">
            <div className="min-w-[180px]">
              <label className="block text-xs font-semibold text-slate-700">Property Type</label>
              <Select
                value={propertyType}
                onChange={(e) => setPropertyType(e.target.value)}
                className="mt-1.5"
              >
                <option value="residential">Residential</option>
                <option value="commercial">Commercial</option>
              </Select>
            </div>
            <div className="w-36">
              <label className="block text-xs font-semibold text-slate-700">System Size (kW)</label>
              <Input
                type="number"
                step={0.5}
                min={1}
                max={50}
                value={systemKw}
                onChange={(e) => setSystemKw(Number(e.target.value))}
                className="mt-1.5 font-mono tabular-metric"
              />
            </div>
            <Button type="submit">Check Subsidy</Button>
          </form>
          {eligibilityNotes && (
            <p className="mt-4 flex items-center gap-2 rounded-xl border border-forest-900/15 bg-forest-50 px-4 py-3 text-sm font-medium text-forest-950">
              <CheckCircle2 className="h-4 w-4 text-forest-700" /> {eligibilityNotes}
            </p>
          )}
        </Card>

        <div className="mt-8 grid gap-6 md:grid-cols-2">
          {schemes.map((s, idx) => (
            <motion.div
              key={s.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, delay: Math.min(idx * 0.05, 0.25) }}
            >
              <Card className="h-full transition-all duration-200 hover:-translate-y-0.5 hover:border-forest-900/25 hover:shadow-md">
                <Badge tone="forest">{s.max_benefit}</Badge>
                <h3 className="mt-3 font-display text-xl font-bold text-forest-950">{s.title}</h3>
                <p className="text-xs font-medium text-slate-500">{s.authority}</p>
                <p className="mt-3 text-sm text-slate-600">{s.summary}</p>
                <div className="mt-4">
                  <p className="text-xs font-semibold uppercase text-slate-400">Required Documents</p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {s.documents.map((d) => (
                      <Badge key={d} tone="slate">
                        {d}
                      </Badge>
                    ))}
                  </div>
                </div>
                <a
                  href={s.official_url}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-forest-900 hover:underline"
                >
                  Official Portal <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </Card>
            </motion.div>
          ))}
        </div>
      </div>
      <Footer />
    </div>
  );
};

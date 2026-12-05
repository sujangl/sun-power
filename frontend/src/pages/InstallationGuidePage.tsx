import React, { useEffect, useState } from 'react';
import { CheckCircle2, ShieldAlert, Wrench } from 'lucide-react';
import { motion } from 'framer-motion';
import { PublicNavbar } from '../components/layout/PublicNavbar';
import { Footer } from '../components/layout/Footer';
import { Badge, Card } from '../components/ui/Primitives';
import { useAuth } from '../contexts/AuthContext';
import {
  ecosystemApi,
  FALLBACK_STAGES,
  type InstallationProject,
} from '../services/ecosystemApi';

export const InstallationGuidePage: React.FC = () => {
  const { user } = useAuth();
  const [stages, setStages] = useState(FALLBACK_STAGES);
  const [projects, setProjects] = useState<InstallationProject[]>([]);

  useEffect(() => {
    ecosystemApi
      .getStages()
      .then((list) => {
        if (list.length > 0) setStages(list);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!user) return;
    ecosystemApi.listInstallations().then(setProjects).catch(() => {});
  }, [user]);

  return (
    <div className="min-h-screen bg-canvas">
      <PublicNavbar />
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="border-b border-slate-200/80 pb-6">
          <Badge tone="forest">
            <Wrench className="h-3.5 w-3.5" /> Engineering Lifecycle
          </Badge>
          <h1 className="mt-3 font-display text-3xl font-extrabold tracking-tight text-forest-950">
            13-Stage Rooftop Solar Installation Guide &amp; Live Tracker
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-600">
            Track every engineering, DISCOM net-metering, safety, and subsidy milestone from site
            survey through grid commissioning.
          </p>
        </div>

        <div className="mt-6 rounded-2xl border border-amber-300/70 bg-amber-50 p-4 text-xs text-amber-950">
          <p className="flex items-center gap-2 font-bold">
            <ShieldAlert className="h-4 w-4" /> High-Voltage DC Safety Notice
          </p>
          <p className="mt-1">
            Rooftop solar strings operate up to 600–1000V DC in daylight. Only licensed electrical
            technicians should terminate MC4 connectors, DCDB surge arresters, and earthing pits.
          </p>
        </div>

        {user && projects.length > 0 && (
          <Card className="mt-6 border-forest-900/20 bg-forest-50/40">
            <h2 className="font-display text-lg font-bold text-forest-950">
              Your Active Installation Tracker
            </h2>
            {projects.map((p) => (
              <div key={p.id} className="mt-3 rounded-xl bg-white p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-bold text-forest-950">
                      {p.title} (<span className="font-mono tabular-metric">{p.system_kw} kW</span>)
                    </p>
                    <p className="text-xs text-slate-600">Installer: {p.vendor_name}</p>
                  </div>
                  <Badge tone="solar">
                    <span className="font-mono tabular-metric">
                      Stage {p.current_stage} / 13
                    </span>
                  </Badge>
                </div>
                <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${Math.round((p.current_stage / 13) * 100)}%` }}
                    transition={{ duration: 0.5, ease: 'easeOut' }}
                    className="h-full rounded-full bg-forest-900"
                  />
                </div>
                <p className="mt-2 text-xs font-semibold text-forest-800">{p.stage_name}</p>
                {p.stage_notes && <p className="mt-1 text-xs text-slate-500">{p.stage_notes}</p>}
              </div>
            ))}
          </Card>
        )}

        <div className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {stages.map((s) => (
            <Card
              key={s.stage}
              className="p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-forest-900/25 hover:shadow-md"
            >
              <div className="flex items-center gap-2 text-forest-800">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-solar-600" />
                <span className="font-display text-sm font-bold text-forest-950">{s.title}</span>
              </div>
            </Card>
          ))}
        </div>
      </div>
      <Footer />
    </div>
  );
};

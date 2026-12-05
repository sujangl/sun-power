import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, Lock, Users } from 'lucide-react';
import { motion } from 'framer-motion';
import { PublicNavbar } from '../components/layout/PublicNavbar';
import { Footer } from '../components/layout/Footer';
import { Badge, Button, Card } from '../components/ui/Primitives';
import { useAuth } from '../contexts/AuthContext';
import { ecosystemApi, type SolarCollective } from '../services/ecosystemApi';

const FALLBACK_COLLECTIVES: SolarCollective[] = [
  {
    id: 'demo-c-1',
    name: 'Indiranagar 100ft Rd Solar Collective',
    locality: 'Indiranagar',
    city: 'Bengaluru',
    member_count: 8,
    aggregate_kw: 28.5,
    estimated_discount_pct: 15,
    joined: false,
  },
  {
    id: 'demo-c-2',
    name: 'HSR Sector 2 Villa Bulk Group',
    locality: 'HSR Layout',
    city: 'Bengaluru',
    member_count: 12,
    aggregate_kw: 44.0,
    estimated_discount_pct: 18,
    joined: false,
  },
];

export const CommunityPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [collectives, setCollectives] = useState<SolarCollective[]>(FALLBACK_COLLECTIVES);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    ecosystemApi
      .listCollectives()
      .then((list) => {
        if (list.length > 0) setCollectives(list);
      })
      .catch(() => {});
  }, [user]);

  const handleJoin = async (id: string) => {
    if (!user) {
      navigate('/auth');
      return;
    }
    try {
      const updated = await ecosystemApi.joinCollective(id, 3.5);
      setCollectives((prev) => prev.map((c) => (c.id === id ? updated : c)));
      setFeedback(`Joined "${updated.name}"! Aggregate group demand is now ${updated.aggregate_kw} kW.`);
    } catch {
      setFeedback('Could not join collective right now.');
    }
  };

  return (
    <div className="min-h-screen bg-canvas">
      <PublicNavbar />
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="border-b border-slate-200/80 pb-6">
          <Badge tone="solar">
            <Users className="h-3.5 w-3.5" /> Neighbourhood Bulk Solar
          </Badge>
          <h1 className="mt-3 font-display text-3xl font-extrabold tracking-tight text-forest-950">
            Neighbourhood Bulk Solar Collectives
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-600">
            Pool rooftop solar demand with nearby homeowners to unlock bulk EPC vendor discounts
            while keeping individual home addresses completely private.
          </p>
        </div>

        {feedback && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-forest-900/15 bg-forest-50 px-4 py-3 text-sm font-medium text-forest-900">
            <CheckCircle2 className="h-4 w-4 text-forest-700" /> {feedback}
          </div>
        )}

        <div className="mt-8 grid gap-6 md:grid-cols-2">
          {collectives.map((c, idx) => (
            <motion.div
              key={c.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, delay: Math.min(idx * 0.05, 0.25) }}
            >
              <Card className="h-full transition-all duration-200 hover:-translate-y-0.5 hover:border-forest-900/25 hover:shadow-md">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="font-display text-xl font-bold text-forest-950">{c.name}</h2>
                    <p className="mt-1 text-xs text-slate-600">
                      {c.locality}, {c.city}
                    </p>
                  </div>
                  <Badge tone="solar">
                    <span className="font-mono tabular-metric">
                      ~{c.estimated_discount_pct}% Bulk Discount
                    </span>
                  </Badge>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-4 rounded-xl bg-forest-50/70 p-4 text-sm">
                  <div>
                    <p className="text-xs text-slate-500">Participating Homes</p>
                    <p className="font-mono text-xl font-bold tabular-metric text-forest-950">
                      {c.member_count}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Aggregate Demand</p>
                    <p className="font-mono text-xl font-bold tabular-metric text-forest-950">
                      {c.aggregate_kw} kW
                    </p>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between">
                  <span className="flex items-center gap-1 text-[11px] text-slate-500">
                    <Lock className="h-3 w-3" /> Home addresses never shared publicly
                  </span>
                  <Button disabled={c.joined} onClick={() => handleJoin(c.id)}>
                    {c.joined ? 'Joined' : 'Join Collective'}
                  </Button>
                </div>
              </Card>
            </motion.div>
          ))}
        </div>
      </div>
      <Footer />
    </div>
  );
};

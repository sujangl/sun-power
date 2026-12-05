import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Wrench } from 'lucide-react';
import { PublicNavbar } from '../components/layout/PublicNavbar';
import { Footer } from '../components/layout/Footer';
import { Badge, Button, Card } from '../components/ui/Primitives';

export const ModulePlaceholderPage: React.FC<{
  title: string;
  milestone: string;
  description: string;
}> = ({ title, milestone, description }) => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-canvas">
      <PublicNavbar />
      <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <Card className="p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-forest-50 text-forest-900">
            <Wrench className="h-6 w-6" />
          </div>
          <div className="mt-4">
            <Badge tone="solar">{milestone}</Badge>
          </div>
          <h1 className="mt-3 font-display text-2xl font-extrabold text-forest-950">{title}</h1>
          <p className="mt-2 text-sm text-slate-600">{description}</p>
          <div className="mt-6 flex justify-center gap-3">
            <Button variant="outline" onClick={() => navigate('/')}>
              <ArrowLeft className="h-4 w-4" /> Back Home
            </Button>
            <Button onClick={() => navigate('/dashboard')}>Open Dashboard</Button>
          </div>
        </Card>
      </div>
      <Footer />
    </div>
  );
};

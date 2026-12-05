import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { resolveDefaultDashboardPath } from '../config/dashboardNav';
import { PublicNavbar } from '../components/layout/PublicNavbar';
import { Button, Card } from '../components/ui/Primitives';

export const UnauthorizedPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-canvas">
      <PublicNavbar />
      <main className="mx-auto max-w-xl px-4 py-16">
        <Card className="p-8 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
            <ShieldAlert className="h-7 w-7" />
          </div>
          <h1 className="mt-4 font-display text-2xl font-extrabold text-forest-950">
            Unauthorized Workspace Access
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Your current role permissions ({user?.roles.join(', ') || 'guest'}) do not grant access
            to that restricted dashboard. Access control is enforced on both frontend and backend
            APIs.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            {user ? (
              <Button onClick={() => navigate(resolveDefaultDashboardPath(user.primary_role))}>
                Go to My Authorized Workspace
              </Button>
            ) : (
              <Button onClick={() => navigate('/auth')}>Sign In</Button>
            )}
            <Button variant="outline" onClick={() => navigate('/')}>
              Return Home
            </Button>
          </div>
        </Card>
      </main>
    </div>
  );
};

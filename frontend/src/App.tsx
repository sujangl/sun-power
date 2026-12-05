import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import type { UserRole } from './types';
import { HomePage } from './pages/HomePage';
import { AuthPage } from './pages/AuthPage';
import { ModulePlaceholderPage } from './pages/ModulePlaceholderPage';
import { CustomerDashboardPage } from './pages/dashboards/CustomerDashboardPage';
import { EVHostDashboardPage } from './pages/dashboards/EVHostDashboardPage';
import { ExpertDashboardPage } from './pages/dashboards/ExpertDashboardPage';
import { VendorDashboardPage } from './pages/dashboards/VendorDashboardPage';
import { AdminDashboardPage } from './pages/dashboards/AdminDashboardPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
    },
  },
});

const ProtectedRoute: React.FC<{ roles?: UserRole[]; children: React.ReactNode }> = ({
  roles,
  children,
}) => {
  const { user, loading, hasRole } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas text-sm font-semibold text-forest-900">
        Loading SolarConnect...
      </div>
    );
  }
  if (!user) return <Navigate to="/auth" replace />;
  if (roles && !roles.some((r) => hasRole(r))) {
    return <Navigate to="/dashboard" replace />;
  }
  return <>{children}</>;
};

export const AppRoutes: React.FC = () => (
  <Routes>
    <Route path="/" element={<HomePage />} />
    <Route path="/auth" element={<AuthPage />} />

    {/* Core Feature Modules (implemented step-by-step across milestones) */}
    <Route
      path="/calculator"
      element={
        <ModulePlaceholderPage
          title="Solar Energy, Cost, Savings & 25-Year ROI Calculator"
          milestone="Next Up — Milestone 2"
          description="Regional DISCOM tariffs, PM Surya Ghar subsidies, 25-year degradation curves, and net-metering usage bill simulator."
        />
      }
    />
    <Route
      path="/3d-design"
      element={
        <ModulePlaceholderPage
          title="Interactive 3D Rooftop Visualization & Panel Placement"
          milestone="Upcoming — Milestone 3"
          description="Custom 3D terrace modeling, click-to-place solar panels, shading simulation, and electrical installation view."
        />
      }
    />
    <Route
      path="/rooftop-analysis"
      element={
        <ModulePlaceholderPage
          title="Rooftop Profile & Suitability Analysis"
          milestone="Upcoming — Milestone 3"
          description="GPS rooftop pin selection, photo uploads, usable terrace sizing, and suitability scoring."
        />
      }
    />
    <Route
      path="/experts"
      element={
        <ModulePlaceholderPage
          title="One-on-One Solar Expert Consultation"
          milestone="Upcoming — Milestone 4"
          description="Verified solar consultants, availability windows, and instant appointment booking."
        />
      }
    />
    <Route
      path="/ev-charging"
      element={
        <ModulePlaceholderPage
          title="Peer-to-Peer EV Charging Marketplace"
          milestone="Upcoming — Milestone 5"
          description="Discover, book, QR-scan, and pay for private EV chargers across neighbourhoods."
        />
      }
    />
    <Route
      path="/vendors"
      element={
        <ModulePlaceholderPage
          title="Verified Solar Vendors & Quotation Comparison"
          milestone="Upcoming — Milestone 6"
          description="Browse certified solar EPC vendors, request quotes, and compare warranties side by side."
        />
      }
    />
    <Route
      path="/installation-guide"
      element={
        <ModulePlaceholderPage
          title="13-Stage Solar Installation Guide & Tracker"
          milestone="Upcoming — Milestone 6"
          description="Step-by-step solar engineering stages, safety protocols, and live project tracking."
        />
      }
    />
    <Route
      path="/schemes"
      element={
        <ModulePlaceholderPage
          title="Government Solar Subsidies & Schemes"
          milestone="Upcoming — Milestone 6"
          description="PM Surya Ghar and state DISCOM scheme eligibility check and document checklist."
        />
      }
    />
    <Route
      path="/community"
      element={
        <ModulePlaceholderPage
          title="Neighbourhood Bulk Solar Collectives"
          milestone="Upcoming — Milestone 6"
          description="Join privacy-masked locality solar groups to unlock bulk installation pricing."
        />
      }
    />

    {/* Separate Role Dashboards */}
    <Route
      path="/dashboard"
      element={
        <ProtectedRoute>
          <CustomerDashboardPage />
        </ProtectedRoute>
      }
    />
    <Route
      path="/dashboard/ev-host"
      element={
        <ProtectedRoute roles={['ev_host']}>
          <EVHostDashboardPage />
        </ProtectedRoute>
      }
    />
    <Route
      path="/dashboard/expert"
      element={
        <ProtectedRoute roles={['expert']}>
          <ExpertDashboardPage />
        </ProtectedRoute>
      }
    />
    <Route
      path="/dashboard/vendor"
      element={
        <ProtectedRoute roles={['vendor']}>
          <VendorDashboardPage />
        </ProtectedRoute>
      }
    />
    <Route
      path="/dashboard/admin"
      element={
        <ProtectedRoute roles={['admin']}>
          <AdminDashboardPage />
        </ProtectedRoute>
      }
    />
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes>
);

export const App: React.FC = () => (
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AuthProvider>
  </QueryClientProvider>
);

export default App;

import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ThemeProvider } from './contexts/ThemeContext';
import type { UserRole } from './types';
import { HomePage } from './pages/HomePage';
import { AuthPage } from './pages/AuthPage';
import { SolarCalculatorPage } from './pages/SolarCalculatorPage';
import { ThreeDSolarDesignPage } from './pages/ThreeDSolarDesignPage';
import { RooftopAnalysisPage } from './pages/RooftopAnalysisPage';
import { ExpertsPage } from './pages/ExpertsPage';
import { EVChargingPage } from './pages/EVChargingPage';
import { EVRescuePage } from './pages/EVRescuePage';
import { VendorsPage } from './pages/VendorsPage';
import { InstallationGuidePage } from './pages/InstallationGuidePage';
import { SchemesPage } from './pages/SchemesPage';
import { CommunityPage } from './pages/CommunityPage';
import { CustomerDashboardPage } from './pages/dashboards/CustomerDashboardPage';
import { EVHostDashboardPage } from './pages/dashboards/EVHostDashboardPage';
import { EVOwnerDashboardPage } from './pages/dashboards/EVOwnerDashboardPage';
import { ExpertDashboardPage } from './pages/dashboards/ExpertDashboardPage';
import { VendorDashboardPage } from './pages/dashboards/VendorDashboardPage';
import { RescueAgentDashboardPage } from './pages/dashboards/RescueAgentDashboardPage';
import { AdminDashboardPage } from './pages/dashboards/AdminDashboardPage';
import { WorkspaceSelectPage } from './pages/WorkspaceSelectPage';
import { UnauthorizedPage } from './pages/UnauthorizedPage';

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
    return <Navigate to="/unauthorized" replace />;
  }
  return <>{children}</>;
};

export const AppRoutes: React.FC = () => (
  <Routes>
    <Route path="/" element={<HomePage />} />
    <Route path="/auth" element={<AuthPage />} />

    {/* Core Feature Modules */}
    <Route path="/calculator" element={<SolarCalculatorPage />} />
    <Route path="/3d-design" element={<ThreeDSolarDesignPage />} />
    <Route path="/rooftop-analysis" element={<RooftopAnalysisPage />} />
    <Route path="/experts" element={<ExpertsPage />} />
    <Route path="/ev-charging" element={<EVChargingPage />} />
    <Route path="/ev-rescue" element={<EVRescuePage />} />
    <Route path="/vendors" element={<VendorsPage />} />
    <Route path="/installation-guide" element={<InstallationGuidePage />} />
    <Route path="/schemes" element={<SchemesPage />} />
    <Route path="/community" element={<CommunityPage />} />

    {/* Multi-Role Workspace Selector & RBAC Unauthorized */}
    <Route
      path="/workspaces"
      element={
        <ProtectedRoute>
          <WorkspaceSelectPage />
        </ProtectedRoute>
      }
    />
    <Route path="/unauthorized" element={<UnauthorizedPage />} />

    {/* Separate Role Dashboards (6 Primary Workspaces + Rescue Technician) */}
    <Route
      path="/dashboard"
      element={
        <ProtectedRoute roles={['customer']}>
          <CustomerDashboardPage />
        </ProtectedRoute>
      }
    />
    <Route
      path="/dashboard/homeowner/:section"
      element={
        <ProtectedRoute roles={['customer']}>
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
      path="/dashboard/ev-host/:section"
      element={
        <ProtectedRoute roles={['ev_host']}>
          <EVHostDashboardPage />
        </ProtectedRoute>
      }
    />
    <Route
      path="/dashboard/ev-owner"
      element={
        <ProtectedRoute roles={['ev_owner']}>
          <EVOwnerDashboardPage />
        </ProtectedRoute>
      }
    />
    <Route
      path="/dashboard/ev-owner/:section"
      element={
        <ProtectedRoute roles={['ev_owner']}>
          <EVOwnerDashboardPage />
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
      path="/dashboard/expert/:section"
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
      path="/dashboard/vendor/:section"
      element={
        <ProtectedRoute roles={['vendor']}>
          <VendorDashboardPage />
        </ProtectedRoute>
      }
    />
    <Route
      path="/dashboard/rescue-agent"
      element={
        <ProtectedRoute roles={['rescue_agent']}>
          <RescueAgentDashboardPage />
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
    <Route
      path="/dashboard/admin/:section"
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
  <ThemeProvider>
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  </ThemeProvider>
);

export default App;

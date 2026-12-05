import { apiFetch } from './apiClient';
import type {
  AdminDashboardData,
  ChargerHostDashboardData,
  EVOwnerDashboardData,
  EVOwnerVehicle,
  ExpertDashboardData,
  GlobalSearchResult,
  HomeownerDashboardData,
  PlatformNotification,
  SupportTicket,
  VendorCatalogItem,
  VendorDashboardData,
} from '../types/dashboard';

export const dashboardApi = {
  getHomeowner: () => apiFetch<HomeownerDashboardData>('/dashboard/homeowner'),
  getVendor: () => apiFetch<VendorDashboardData>('/dashboard/vendor'),
  getExpert: () => apiFetch<ExpertDashboardData>('/dashboard/expert'),
  getChargerHost: () => apiFetch<ChargerHostDashboardData>('/dashboard/charger-host'),
  getEvOwner: () => apiFetch<EVOwnerDashboardData>('/dashboard/ev-owner'),
  getAdmin: () => apiFetch<AdminDashboardData>('/dashboard/admin'),

  search: (q: string, role: string) =>
    apiFetch<{ role: string; query: string; results: GlobalSearchResult[] }>(
      `/dashboard/search?q=${encodeURIComponent(q)}&role=${encodeURIComponent(role)}`,
    ),

  listNotifications: (roleScope?: string) =>
    apiFetch<PlatformNotification[]>(
      roleScope ? `/notifications?role_scope=${encodeURIComponent(roleScope)}` : '/notifications',
    ),
  markNotificationRead: (id: string) =>
    apiFetch<{ id: string; is_read: boolean }>(`/notifications/${id}/read`, { method: 'PATCH' }),
  markAllNotificationsRead: (roleScope?: string) =>
    apiFetch<{ updated: number }>(
      roleScope
        ? `/notifications/read-all?role_scope=${encodeURIComponent(roleScope)}`
        : '/notifications/read-all',
      { method: 'POST' },
    ),

  addVendorCatalogItem: (payload: {
    item_type: 'product' | 'package';
    name: string;
    brand: string;
    capacity_kw: number;
    price_inr: number;
    warranty_years: number;
    specs_summary: string;
  }) =>
    apiFetch<VendorCatalogItem>('/vendor/catalog', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteVendorCatalogItem: (id: string) =>
    apiFetch<void>(`/vendor/catalog/${id}`, { method: 'DELETE' }),
  updateVendorProfile: (payload: Record<string, unknown>) =>
    apiFetch<Record<string, unknown>>('/vendor/profile', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  addEvVehicle: (payload: Omit<EVOwnerVehicle, 'id'>) =>
    apiFetch<EVOwnerVehicle>('/ev-owner/vehicles', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteEvVehicle: (id: string) =>
    apiFetch<void>(`/ev-owner/vehicles/${id}`, { method: 'DELETE' }),
  toggleFavoriteCharger: (chargerId: string) =>
    apiFetch<{ charger_id: string; is_favorite: boolean }>(`/ev-owner/favorites/${chargerId}`, {
      method: 'POST',
    }),

  listSupportTickets: () => apiFetch<SupportTicket[]>('/support/tickets'),
  createSupportTicket: (payload: { role_scope: string; subject: string; message: string }) =>
    apiFetch<SupportTicket>('/support/tickets', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  adminUpdateUser: (
    userId: string,
    payload: { is_active?: boolean; is_verified?: boolean; roles?: string[]; primary_role?: string },
  ) =>
    apiFetch<Record<string, unknown>>(`/admin/users/${userId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  adminVerifyVendor: (vendorId: string, verified: boolean) =>
    apiFetch<Record<string, unknown>>(`/admin/vendors/${vendorId}/verify?verified=${verified}`, {
      method: 'PATCH',
    }),
  adminVerifyExpert: (expertId: string, verified: boolean) =>
    apiFetch<Record<string, unknown>>(`/admin/experts/${expertId}/verify?verified=${verified}`, {
      method: 'PATCH',
    }),
  adminVerifyCharger: (chargerId: string, verified: boolean) =>
    apiFetch<Record<string, unknown>>(`/admin/chargers/${chargerId}/verify?verified=${verified}`, {
      method: 'PATCH',
    }),
  adminUpdateSetting: (key: string, valueJson: Record<string, unknown>) =>
    apiFetch<Record<string, unknown>>(`/admin/settings/${key}`, {
      method: 'PUT',
      body: JSON.stringify({ value_json: valueJson }),
    }),
};

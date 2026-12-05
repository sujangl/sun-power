import { apiFetch } from './apiClient';
import type { AuthTokenResponse, LoginPayload, RegisterPayload, User, UserRole } from '../types';

export const authApi = {
  register: (payload: RegisterPayload) =>
    apiFetch<AuthTokenResponse>('/auth/register', {
      method: 'POST',
      auth: false,
      body: JSON.stringify(payload),
    }),

  login: (payload: LoginPayload) =>
    apiFetch<AuthTokenResponse>('/auth/login', {
      method: 'POST',
      auth: false,
      body: JSON.stringify(payload),
    }),

  refresh: (refreshToken: string) =>
    apiFetch<AuthTokenResponse>('/auth/refresh', {
      method: 'POST',
      auth: false,
      body: JSON.stringify({ refresh_token: refreshToken }),
    }),

  logout: (refreshToken: string) =>
    apiFetch<void>('/auth/logout', {
      method: 'POST',
      auth: false,
      body: JSON.stringify({ refresh_token: refreshToken }),
    }),

  getMe: () => apiFetch<User>('/users/me'),

  updateMe: (payload: Partial<Pick<User, 'full_name' | 'phone' | 'city' | 'state'>>) =>
    apiFetch<User>('/users/me', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  activateRole: (role: Exclude<UserRole, 'admin'>) =>
    apiFetch<User>('/users/me/roles', {
      method: 'POST',
      body: JSON.stringify({ role }),
    }),
};

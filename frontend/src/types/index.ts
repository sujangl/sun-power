export type UserRole =
  | 'customer'
  | 'ev_owner'
  | 'ev_host'
  | 'expert'
  | 'vendor'
  | 'rescue_agent'
  | 'admin';

export interface User {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  city: string;
  state: string;
  primary_role: UserRole;
  roles: UserRole[];
  is_active: boolean;
  is_verified: boolean;
  created_at: string;
}

export interface AuthTokenResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
  user: User;
}

export interface RegisterPayload {
  full_name: string;
  email: string;
  password: string;
  phone?: string;
  city: string;
  state: string;
  primary_role: Exclude<UserRole, 'admin'>;
}

export interface LoginPayload {
  email: string;
  password: string;
}

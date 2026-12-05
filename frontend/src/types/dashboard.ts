export interface PlatformNotification {
  id: string;
  role_scope: string;
  title: string;
  message: string;
  category: string;
  action_url: string | null;
  is_read: boolean;
  created_at: string;
}

export interface GlobalSearchResult {
  id: string;
  title: string;
  subtitle: string;
  category: string;
  route: string;
}

export interface HomeownerDashboardData {
  role: 'customer';
  summary: {
    solar_capacity_kw: number;
    estimated_monthly_kwh: number;
    estimated_monthly_savings_inr: number;
    rooftop_assessment_status: string;
    installation_status: string;
    properties_count: number;
    designs_count: number;
    calculations_count: number;
    quotations_count: number;
    appointments_count: number;
    ev_host_earnings_inr: number | null;
    unread_notifications: number;
  };
  recent_quotations: Array<{
    id: string;
    vendor_name: string;
    system_kw: number;
    quoted_total_inr: number | null;
    status: string;
    created_at: string;
  }>;
  upcoming_appointments: Array<{
    id: string;
    expert_name: string;
    topic: string;
    scheduled_date: string;
    scheduled_slot: string;
    status: string;
    meeting_link: string;
  }>;
  installations: Array<{
    id: string;
    title: string;
    system_kw: number;
    current_stage: number;
    vendor_name: string;
    stage_notes: string | null;
  }>;
  properties: Array<{
    id: string;
    name: string;
    property_type: string;
    city: string;
    usable_area_sqft: number;
    suitability_score: number;
  }>;
  monitoring_series: Array<{ month: string; generation_kwh: number; savings_inr: number }>;
  monitoring_is_simulated: boolean;
  notifications: PlatformNotification[];
}

export interface VendorCatalogItem {
  id: string;
  item_type: 'product' | 'package';
  name: string;
  brand: string;
  capacity_kw: number;
  price_inr: number;
  warranty_years: number;
  specs_summary: string;
  is_active: boolean;
}

export interface VendorDashboardData {
  role: 'vendor';
  vendor_profile: {
    id: string;
    company_name: string;
    city: string;
    state: string;
    mnre_empanelled: boolean;
    warranty_years: number;
    price_per_kw_inr: number;
    panel_brands: string[];
    rating_avg: number;
    is_verified: boolean;
  } | null;
  summary: {
    verification_status: string;
    open_quotations: number;
    total_quotations: number;
    active_projects: number;
    catalog_count: number;
    pipeline_value_inr: number;
    rating_avg: number;
    unread_notifications: number;
  };
  catalog_items: VendorCatalogItem[];
  revenue_series: Array<{ month: string; revenue_k: number; leads: number }>;
  revenue_is_simulated: boolean;
  notifications: PlatformNotification[];
}

export interface ExpertDashboardData {
  role: 'expert';
  summary: {
    verification_status: string;
    pending_requests: number;
    confirmed_sessions: number;
    completed_sessions: number;
    total_earnings_inr: number;
    rating_avg: number;
    review_count: number;
    unread_notifications: number;
  };
  earnings_series: Array<{ month: string; sessions: number; earnings_inr: number }>;
  reviews: Array<{
    id: string;
    customer_name: string;
    rating: number;
    comment: string | null;
    topic: string;
  }>;
  notifications: PlatformNotification[];
}

export interface ChargerHostDashboardData {
  role: 'ev_host';
  summary: {
    total_chargers: number;
    online_chargers: number;
    verified_chargers: number;
    pending_bookings: number;
    active_sessions: number;
    completed_sessions: number;
    net_earnings_inr: number;
    available_balance_inr: number;
    unread_notifications: number;
  };
  payouts: Array<{
    id: string;
    amount_inr: number;
    upi_or_bank: string;
    status: string;
    created_at: string;
  }>;
  earnings_series: Array<{ month: string; kwh: number; net_inr: number }>;
  notifications: PlatformNotification[];
}

export interface EVOwnerVehicle {
  id: string;
  make: string;
  model: string;
  vehicle_type: string;
  connector_type: string;
  battery_kwh: number;
  registration_no: string | null;
}

export interface EVOwnerDashboardData {
  role: 'ev_owner';
  summary: {
    nearby_chargers_count: number;
    upcoming_bookings: number;
    active_sessions: number;
    completed_sessions: number;
    total_kwh_charged: number;
    total_spent_inr: number;
    favorite_count: number;
    unread_notifications: number;
  };
  vehicles: EVOwnerVehicle[];
  favorite_charger_ids: string[];
  nearby_chargers: Array<{
    id: string;
    title: string;
    connector_type: string;
    power_kw: number;
    price_per_kwh_inr: number;
    locality: string;
    city: string;
    latitude: number;
    longitude: number;
    qr_token: string;
    is_available: boolean;
    is_favorite: boolean;
  }>;
  bookings: Array<{
    id: string;
    charger_id: string;
    charger_title: string;
    locality: string;
    booking_date: string;
    time_slot: string;
    duration_hours: number;
    estimated_kwh: number;
    gross_amount_inr: number;
    payment_status: string;
    status: string;
    revealed_address: string | null;
  }>;
  receipts: Array<{
    id: string;
    booking_id: string;
    receipt_number: string;
    amount_inr: number;
    status: string;
    created_at: string;
  }>;
  charging_series: Array<{ month: string; kwh: number; spend_inr: number }>;
  notifications: PlatformNotification[];
}

export interface AdminDashboardData {
  role: 'admin';
  summary: {
    total_users: number;
    pending_verifications: number;
    verified_vendors: number;
    verified_experts: number;
    verified_chargers: number;
    total_projects: number;
    total_ev_bookings: number;
    total_transactions_inr: number;
    open_tickets: number;
    unread_notifications: number;
  };
  users: Array<{
    id: string;
    full_name: string;
    email: string;
    city: string;
    primary_role: string;
    roles: string[];
    is_active: boolean;
    is_verified: boolean;
  }>;
  vendors: Array<{
    id: string;
    company_name: string;
    city: string;
    price_per_kw_inr: number;
    is_verified: boolean;
  }>;
  experts: Array<{
    id: string;
    full_name: string;
    specialty: string;
    city: string;
    consultation_fee_inr: number;
    is_verified: boolean;
  }>;
  chargers: Array<{
    id: string;
    title: string;
    locality: string;
    connector_type: string;
    power_kw: number;
    is_verified: boolean;
    is_available: boolean;
  }>;
  projects: Array<{
    id: string;
    title: string;
    system_kw: number;
    current_stage: number;
    customer_name: string;
    vendor_name: string;
  }>;
  bookings: Array<{
    id: string;
    charger_title: string;
    driver_name: string;
    gross_amount_inr: number;
    payment_status: string;
    status: string;
  }>;
  payments: Array<{
    id: string;
    receipt_number: string;
    amount_inr: number;
    status: string;
    mode: string;
    created_at: string;
  }>;
  payouts: Array<{
    id: string;
    host_id: string;
    amount_inr: number;
    upi_or_bank: string;
    status: string;
    created_at: string;
  }>;
  collectives: Array<{
    id: string;
    name: string;
    locality: string;
    member_count: number;
    aggregate_kw: number;
  }>;
  tickets: Array<{
    id: string;
    role_scope: string;
    subject: string;
    message: string;
    status: string;
  }>;
  audit_logs: Array<{
    id: string;
    actor_email: string;
    action: string;
    target_type: string;
    target_id: string;
    details: Record<string, unknown>;
    created_at: string;
  }>;
  configs: Record<string, Record<string, unknown>>;
  platform_series: Array<{ month: string; solar_kw: number; ev_tx_inr: number }>;
  notifications: PlatformNotification[];
}

export interface SupportTicket {
  id: string;
  role_scope: string;
  subject: string;
  message: string;
  status: string;
  admin_reply?: string | null;
  created_at: string;
}

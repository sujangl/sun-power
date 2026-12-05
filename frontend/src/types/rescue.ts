export type VehicleCategory =
  | 'Electric Scooter'
  | 'Electric Bike'
  | 'Electric Car'
  | 'Other';

export interface RescueCategory {
  slug: string;
  title: string;
  description: string;
  expected_procedure: string;
  required_expertise: string;
  safety_notes: string;
  base_inspection_fee_inr: number;
  travel_fee_per_km_inr: number;
  labour_fee_inr: number;
  emergency_surcharge_inr: number;
  commission_pct: number;
  min_charge_inr: number;
  is_active: boolean;
}

export interface NearbyRescueAgent {
  id: string;
  full_name: string;
  headline: string;
  experience_years: number;
  supported_vehicles: string[];
  specializations: string[];
  service_city: string;
  distance_km: number;
  eta_minutes: number;
  rating_avg: number;
  review_count: number;
  verification_status: string;
  is_online: boolean;
  approx_lat: number;
  approx_lng: number;
  contact_number: string;
  demo_location_label: string;
  is_demo?: boolean;
}

export interface RescueQuote {
  id: string;
  diagnosis_notes: string;
  line_items: Array<{ label: string; item_type: 'parts' | 'labour'; amount_inr: number }>;
  parts_total_inr: number;
  labour_total_inr: number;
  total_additional_inr: number;
  status: 'pending' | 'approved' | 'rejected';
}

export interface RescueInvoice {
  id: string;
  inspection_fee_inr: number;
  travel_fee_inr: number;
  labour_fee_inr: number;
  parts_fee_inr: number;
  emergency_surcharge_inr: number;
  gross_total_inr: number;
  commission_pct: number;
  platform_commission_inr: number;
  agent_net_inr: number;
  work_summary: string;
  before_photos: string[];
  after_photos: string[];
  payment_method: 'online' | 'upi' | 'cash';
  payment_status: 'unpaid' | 'paid' | 'refunded' | 'cash_pending';
  receipt_number: string;
}

export interface RescueRequest {
  id: string;
  customer_id: string;
  customer_name: string;
  category_slug: string;
  vehicle_type: VehicleCategory;
  vehicle_brand: string;
  vehicle_model: string;
  registration_number: string | null;
  battery_pct: number | null;
  symptoms: string[];
  description: string;
  media_urls: string[];
  latitude: number;
  longitude: number;
  location_accuracy_m: number | null;
  address: string;
  landmark: string | null;
  location_notes: string | null;
  search_radius_km: number;
  estimated_fee_inr: number;
  hazard_flagged: boolean;
  status: string;
  assigned_agent_id: string | null;
  assigned_agent: {
    id: string;
    full_name: string;
    headline: string;
    rating_avg: number;
    review_count: number;
    verification_status: string;
    current_lat: number | null;
    current_lng: number | null;
    location_updated_at: string | null;
    distance_km: number | null;
    eta_minutes: number | null;
    contact_number?: string;
  } | null;
  expires_at: string;
  created_at: string;
  dispatched_agents_count?: number;
  offer_distance_km?: number;
  quotes: RescueQuote[];
  invoice: RescueInvoice | null;
  review: { rating: number; comment: string | null } | null;
}

export interface RescueAgentProfile {
  id: string;
  user_id: string;
  full_name: string;
  headline: string;
  experience_years: number;
  supported_vehicles: string[];
  specializations: string[];
  supported_brands: string[];
  service_city: string;
  service_radius_km: number;
  working_hours: string;
  verification_status: 'pending' | 'approved' | 'rejected' | 'suspended';
  is_online: boolean;
  current_lat: number | null;
  current_lng: number | null;
  location_updated_at: string | null;
  rating_avg: number;
  review_count: number;
  total_jobs: number;
  documents: Array<{
    id: string;
    doc_type: string;
    doc_number: string;
    file_url: string;
    status: string;
    reviewer_notes: string | null;
  }>;
}

export interface RescueAgentEarnings {
  gross_service_revenue_inr: number;
  parts_revenue_inr: number;
  platform_commission_inr: number;
  net_agent_earnings_inr: number;
  pending_payouts_inr: number;
  withdrawable_balance_inr: number;
  completed_payments_count: number;
  transactions: Array<{
    id: string;
    request_id: string;
    gross_total_inr: number;
    platform_commission_inr: number;
    agent_net_inr: number;
    payment_status: string;
    receipt_number: string;
    created_at: string;
  }>;
}

export type ConnectorType = 'Type 2' | 'CCS2' | 'Bharat AC-001' | '16A Socket';

export interface EVCharger {
  id: string;
  host_id: string;
  host_name: string;
  title: string;
  connector_type: ConnectorType;
  power_kw: number;
  price_per_kwh_inr: number;
  price_per_hour_inr: number;
  city: string;
  locality: string;
  full_address: string | null;
  latitude: number;
  longitude: number;
  amenities: string[];
  availability_hours: string;
  qr_token: string;
  is_available: boolean;
  is_verified: boolean;
  distance_km?: number | null;
}

export interface ChargerBooking {
  id: string;
  charger_id: string;
  charger_title: string;
  connector_type: string;
  locality: string;
  revealed_address: string | null;
  driver_id: string;
  driver_name: string;
  host_id: string;
  host_name: string;
  booking_date: string;
  time_slot: string;
  duration_hours: number;
  estimated_kwh: number;
  gross_amount_inr: number;
  platform_fee_inr: number;
  host_net_inr: number;
  payment_status: 'unpaid' | 'paid' | 'refunded';
  status: 'pending' | 'confirmed' | 'active' | 'completed' | 'cancelled';
  actual_kwh_delivered: number | null;
  created_at: string;
}

export interface PaymentOrder {
  transaction_id: string;
  booking_id: string;
  order_id: string;
  amount_inr: number;
  currency: string;
  mode: string;
  sandbox_payment_id: string;
  sandbox_signature: string;
}

export interface PaymentReceipt {
  transaction_id: string;
  booking_id: string;
  order_id: string;
  payment_id: string;
  amount_inr: number;
  status: string;
  receipt_number: string;
}

export interface HostEarnings {
  gross_earnings_inr: number;
  platform_fees_inr: number;
  net_earnings_inr: number;
  total_payouts_requested_inr: number;
  available_balance_inr: number;
  completed_sessions: number;
  payout_history: Array<{
    id: string;
    amount_inr: number;
    upi_or_bank: string;
    status: string;
    created_at: string;
  }>;
}

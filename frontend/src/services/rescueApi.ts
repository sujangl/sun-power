import { apiFetch } from './apiClient';
import type {
  NearbyRescueAgent,
  RescueAgentEarnings,
  RescueAgentProfile,
  RescueCategory,
  RescueRequest,
  VehicleCategory,
} from '../types/rescue';

export const FALLBACK_CATEGORIES: RescueCategory[] = [
  {
    slug: 'battery-assistance',
    title: 'Battery Assistance',
    description: 'Portable top-up charging support, 12V auxiliary jump-start, and towing triage.',
    expected_procedure: 'Inspect BMS fault indicators and deliver portable range top-up.',
    required_expertise: 'EV BMS & Portable DC/AC Top-Up',
    safety_notes: 'Do NOT open high-voltage lithium packs on the roadside. If battery swelling or smoke is present, evacuate immediately.',
    base_inspection_fee_inr: 100,
    travel_fee_per_km_inr: 12,
    labour_fee_inr: 200,
    emergency_surcharge_inr: 50,
    commission_pct: 15,
    min_charge_inr: 300,
    is_active: true,
  },
  {
    slug: 'tyre-assistance',
    title: 'Tyre Assistance',
    description: 'Tubeless puncture repair, valve replacement, and portable air inflation.',
    expected_procedure: 'Immobilize hub motor safely and plug puncture.',
    required_expertise: 'EV Hub-Motor Safe Tyre Service',
    safety_notes: 'Always disconnect ignition before loosening rear hub motor axle.',
    base_inspection_fee_inr: 80,
    travel_fee_per_km_inr: 10,
    labour_fee_inr: 150,
    emergency_surcharge_inr: 40,
    commission_pct: 15,
    min_charge_inr: 250,
    is_active: true,
  },
  {
    slug: 'charging-assistance',
    title: 'Charging Assistance',
    description: 'Charge port lockouts, Type-2/CCS2 handshake faults, and EVSE adapter issues.',
    expected_procedure: 'Inspect pilot signal continuity and release stuck connector.',
    required_expertise: 'EVSE & On-Board Charger Diagnostics',
    safety_notes: 'Never force a locked charging gun; use manual release.',
    base_inspection_fee_inr: 100,
    travel_fee_per_km_inr: 12,
    labour_fee_inr: 220,
    emergency_surcharge_inr: 50,
    commission_pct: 15,
    min_charge_inr: 320,
    is_active: true,
  },
  {
    slug: 'starting-problem',
    title: 'Vehicle Starting Problem',
    description: 'Kill-switch, side-stand sensor, key fob, and 12V wake-up fault triage.',
    expected_procedure: 'Check 12V auxiliary voltage, interlocks, and main fuses.',
    required_expertise: 'EV Low-Voltage & Interlock Diagnostics',
    safety_notes: 'Place vehicle on center stand before testing throttle.',
    base_inspection_fee_inr: 100,
    travel_fee_per_km_inr: 12,
    labour_fee_inr: 180,
    emergency_surcharge_inr: 40,
    commission_pct: 15,
    min_charge_inr: 280,
    is_active: true,
  },
  {
    slug: 'electrical-diagnosis',
    title: 'Electrical Diagnosis',
    description: 'Controller faults, DC-DC converter drops, and wiring harness shorts.',
    expected_procedure: 'Run CAN diagnostic scan and check DC-DC output.',
    required_expertise: 'CAN Bus & Controller Diagnostics',
    safety_notes: 'Use insulated CAT-III gloves before inspecting HV orange harnesses.',
    base_inspection_fee_inr: 120,
    travel_fee_per_km_inr: 12,
    labour_fee_inr: 280,
    emergency_surcharge_inr: 60,
    commission_pct: 15,
    min_charge_inr: 380,
    is_active: true,
  },
  {
    slug: 'emergency-breakdown',
    title: 'Emergency Breakdown',
    description: 'Rapid roadside brake/motor immobilization response and hazard securing.',
    expected_procedure: 'Secure roadside perimeter and restore mobility or prep flatbed.',
    required_expertise: 'Multi-System EV Roadside Triage',
    safety_notes: 'If accident impact, smoke, or sparks occurred, move 30m away and call emergency services.',
    base_inspection_fee_inr: 120,
    travel_fee_per_km_inr: 14,
    labour_fee_inr: 250,
    emergency_surcharge_inr: 80,
    commission_pct: 15,
    min_charge_inr: 350,
    is_active: true,
  },
  {
    slug: 'towing-assistance',
    title: 'Towing Assistance',
    description: 'EV-safe flatbed or wheel-lift recovery to nearest service center.',
    expected_procedure: 'Place EV in tow mode and load safely onto flatbed.',
    required_expertise: 'Flatbed EV Recovery & Transport',
    safety_notes: 'Never rope-tow a permanently excited EV drive axle at speed.',
    base_inspection_fee_inr: 150,
    travel_fee_per_km_inr: 25,
    labour_fee_inr: 450,
    emergency_surcharge_inr: 100,
    commission_pct: 15,
    min_charge_inr: 650,
    is_active: true,
  },
];

export const rescueApi = {
  listCategories: () => apiFetch<RescueCategory[]>('/rescue/categories', { auth: false }),

  discoverNearbyAgents: (params: {
    lat: number;
    lng: number;
    vehicle_type?: string;
    category_slug?: string;
    radius_km?: number;
  }) => {
    const qs = new URLSearchParams({
      lat: String(params.lat),
      lng: String(params.lng),
      radius_km: String(params.radius_km ?? 15),
    });
    if (params.vehicle_type) qs.set('vehicle_type', params.vehicle_type);
    if (params.category_slug) qs.set('category_slug', params.category_slug);
    return apiFetch<NearbyRescueAgent[]>(`/rescue/agents/nearby?${qs.toString()}`, {
      auth: false,
    });
  },

  uploadMedia: (file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    return apiFetch<{ url: string; filename: string }>('/rescue/uploads', {
      method: 'POST',
      body: formData,
    });
  },

  createRequest: (payload: {
    category_slug: string;
    vehicle_type: VehicleCategory;
    vehicle_brand: string;
    vehicle_model: string;
    registration_number?: string;
    battery_pct?: number;
    symptoms: string[];
    description: string;
    media_urls: string[];
    latitude: number;
    longitude: number;
    location_accuracy_m?: number;
    address: string;
    landmark?: string;
    location_notes?: string;
    location_consent: boolean;
    search_radius_km: number;
  }) =>
    apiFetch<RescueRequest>('/rescue/requests', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  listMyRequests: () => apiFetch<RescueRequest[]>('/rescue/requests'),
  getRequest: (id: string) => apiFetch<RescueRequest>(`/rescue/requests/${id}`),
  expandRadius: (id: string, radiusKm = 35) =>
    apiFetch<RescueRequest>(`/rescue/requests/${id}/expand-radius?radius_km=${radiusKm}`, {
      method: 'POST',
    }),
  cancelRequest: (id: string) =>
    apiFetch<RescueRequest>(`/rescue/requests/${id}/cancel`, { method: 'POST' }),

  trackRequest: (id: string) =>
    apiFetch<{
      request_id: string;
      status: string;
      tracking_active: boolean;
      agent_lat?: number | null;
      agent_lng?: number | null;
      location_updated_at?: string | null;
      distance_km?: number | null;
      eta_minutes?: number | null;
    }>(`/rescue/requests/${id}/track`),

  listMessages: (id: string) =>
    apiFetch<Array<{ id: string; sender_role: string; message_text: string; created_at: string }>>(
      `/rescue/requests/${id}/messages`,
    ),
  sendMessage: (id: string, message_text: string) =>
    apiFetch<{ id: string; sender_role: string; message_text: string; created_at: string }>(
      `/rescue/requests/${id}/messages`,
      {
        method: 'POST',
        body: JSON.stringify({ message_text }),
      },
    ),

  decideQuote: (quoteId: string, decision: 'approved' | 'rejected') =>
    apiFetch<{ id: string; status: string }>(`/rescue/quotes/${quoteId}/decision`, {
      method: 'PATCH',
      body: JSON.stringify({ decision }),
    }),

  confirmCompletion: (requestId: string) =>
    apiFetch<{ status: string }>(`/rescue/requests/${requestId}/confirm-completion`, {
      method: 'POST',
    }),

  createPaymentOrder: (invoice_id: string) =>
    apiFetch<{
      order_id: string;
      amount_inr: number;
      currency: string;
      mode: string;
      sandbox_payment_id: string;
      sandbox_signature: string;
    }>('/rescue/payments/orders', {
      method: 'POST',
      body: JSON.stringify({ invoice_id }),
    }),

  verifyPayment: (payload: { order_id: string; payment_id: string; signature: string }) =>
    apiFetch<{ status: string; receipt_number: string; amount_inr: number; payment_id: string }>(
      '/rescue/payments/verify',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    ),

  submitReview: (payload: { request_id: string; rating: number; comment?: string }) =>
    apiFetch<{ rating: number; comment: string | null }>('/rescue/reviews', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  raiseDispute: (payload: { request_id: string; reason: string }) =>
    apiFetch<{ id: string; status: string }>('/rescue/disputes', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Agent APIs
  registerAgent: (payload: {
    headline: string;
    experience_years: number;
    supported_vehicles: string[];
    specializations: string[];
    supported_brands: string[];
    service_city: string;
    service_radius_km: number;
    working_hours: string;
    current_lat?: number;
    current_lng?: number;
  }) =>
    apiFetch<RescueAgentProfile>('/rescue/agents/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getMyAgentProfile: () => apiFetch<RescueAgentProfile>('/rescue/agents/profile'),

  submitAgentDocument: (payload: {
    doc_type: 'gov_id' | 'certification' | 'workshop_license';
    doc_number: string;
    file_url: string;
  }) =>
    apiFetch<{ id: string; doc_type: string; status: string }>('/rescue/agents/documents', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  toggleAvailability: (payload: {
    is_online: boolean;
    current_lat?: number;
    current_lng?: number;
  }) =>
    apiFetch<{ is_online: boolean; verification_status: string }>('/rescue/agents/availability', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  updateLiveLocation: (payload: {
    latitude: number;
    longitude: number;
    active_request_id?: string;
  }) =>
    apiFetch<{ latitude: number; longitude: number; location_updated_at: string }>(
      '/rescue/agents/location',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    ),

  listNearbyRequestsForAgent: () => apiFetch<RescueRequest[]>('/rescue/requests/nearby'),
  acceptRequest: (id: string) =>
    apiFetch<RescueRequest>(`/rescue/requests/${id}/accept`, { method: 'POST' }),
  rejectRequest: (id: string) =>
    apiFetch<{ status: string }>(`/rescue/requests/${id}/reject`, { method: 'POST' }),

  updateJobStatus: (
    id: string,
    payload: {
      status: 'on_the_way' | 'arrived' | 'diagnosing' | 'in_progress' | 'waiting_parts' | 'completed';
      note?: string;
    },
  ) =>
    apiFetch<RescueRequest>(`/rescue/requests/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  submitQuote: (payload: {
    request_id: string;
    diagnosis_notes: string;
    line_items: Array<{ label: string; item_type: 'parts' | 'labour'; amount_inr: number }>;
  }) =>
    apiFetch<{ id: string; total_additional_inr: number; status: string }>('/rescue/quotes', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  submitInvoice: (payload: {
    request_id: string;
    work_summary: string;
    before_photos: string[];
    after_photos: string[];
    payment_method: 'online' | 'upi' | 'cash';
  }) =>
    apiFetch<{ id: string; gross_total_inr: number; receipt_number: string }>('/rescue/invoices', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getAgentEarnings: () => apiFetch<RescueAgentEarnings>('/rescue/agents/earnings'),
  requestAgentPayout: (payload: { amount_inr: number; upi_or_bank: string }) =>
    apiFetch<{ id: string; amount_inr: number; status: string }>('/rescue/agents/payouts', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Admin APIs
  getAdminOverview: () =>
    apiFetch<{
      total_agents: number;
      verified_agents: number;
      pending_verification: number;
      online_agents: number;
      active_requests: number;
      completed_jobs: number;
      cancelled_jobs: number;
      total_transaction_value_inr: number;
      platform_commissions_inr: number;
      agent_payouts_inr: number;
    }>('/rescue/admin/overview'),

  listAdminAgents: () =>
    apiFetch<
      Array<{
        id: string;
        full_name: string;
        email: string;
        headline: string;
        service_city: string;
        service_radius_km: number;
        verification_status: string;
        is_online: boolean;
        total_jobs: number;
        documents: Array<{ id: string; doc_type: string; doc_number: string; status: string }>;
      }>
    >('/rescue/admin/agents'),

  verifyAdminAgent: (
    agentId: string,
    payload: { verification_status: 'approved' | 'rejected' | 'suspended'; reviewer_notes?: string },
  ) =>
    apiFetch<{ id: string; verification_status: string }>(`/rescue/admin/agents/${agentId}/verify`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  listAdminRequests: () =>
    apiFetch<
      Array<{
        id: string;
        customer_name: string;
        category_slug: string;
        vehicle_type: string;
        vehicle_brand: string;
        status: string;
        estimated_fee_inr: number;
        hazard_flagged: boolean;
        latitude: number;
        longitude: number;
        created_at: string;
      }>
    >('/rescue/admin/requests'),

  listAdminDisputes: () =>
    apiFetch<
      Array<{
        id: string;
        request_id: string;
        reason: string;
        status: string;
        refund_amount_inr: number;
      }>
    >('/rescue/admin/disputes'),

  resolveAdminDispute: (
    disputeId: string,
    payload: { status: 'resolved_refund' | 'dismissed'; admin_notes?: string; refund_amount_inr: number },
  ) =>
    apiFetch<{ id: string; status: string }>(`/rescue/admin/disputes/${disputeId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  updateCategoryPricing: (
    slug: string,
    payload: {
      base_inspection_fee_inr: number;
      travel_fee_per_km_inr: number;
      labour_fee_inr: number;
      emergency_surcharge_inr: number;
      commission_pct: number;
      min_charge_inr: number;
    },
  ) =>
    apiFetch<RescueCategory>(`/rescue/admin/categories/${slug}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
};

export function createRescueWebSocket(requestId: string): WebSocket | null {
  try {
    const apiBase =
      import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, '') || 'http://localhost:8000/api/v1';
    const wsUrl = apiBase.replace(/^http/, 'ws') + `/rescue/ws/${requestId}`;
    return new WebSocket(wsUrl);
  } catch {
    return null;
  }
}

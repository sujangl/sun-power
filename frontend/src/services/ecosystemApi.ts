import { apiFetch } from './apiClient';

export interface VendorProfile {
  id: string;
  user_id: string;
  company_name: string;
  city: string;
  state: string;
  mnre_empanelled: boolean;
  warranty_years: number;
  price_per_kw_inr: number;
  panel_brands: string[];
  rating_avg: number;
  is_verified: boolean;
}

export interface QuotationItem {
  id: string;
  customer_id: string;
  customer_name: string;
  vendor_id: string;
  vendor_name: string;
  system_kw: number;
  notes: string | null;
  quoted_total_inr: number | null;
  inverter_brand: string | null;
  status: string;
  created_at: string;
}

export interface InstallationProject {
  id: string;
  title: string;
  system_kw: number;
  current_stage: number;
  stage_name: string;
  stage_notes: string | null;
  vendor_name: string;
  customer_name: string;
}

export interface SolarScheme {
  id: string;
  title: string;
  authority: string;
  max_benefit: string;
  summary: string;
  official_url: string;
  documents: string[];
}

export interface SolarCollective {
  id: string;
  name: string;
  locality: string;
  city: string;
  member_count: number;
  aggregate_kw: number;
  estimated_discount_pct: number;
  joined: boolean;
}

export const FALLBACK_VENDORS: VendorProfile[] = [
  {
    id: 'demo-v-1',
    user_id: 'demo-vu-1',
    company_name: 'Kaveri Solar Systems Pvt. Ltd.',
    city: 'Bengaluru',
    state: 'Karnataka',
    mnre_empanelled: true,
    warranty_years: 25,
    price_per_kw_inr: 53500,
    panel_brands: ['Waaree Mono-PERC', 'Tata Power Solar', 'Adani TOPCon'],
    rating_avg: 4.8,
    is_verified: true,
  },
];

export const FALLBACK_SCHEMES: SolarScheme[] = [
  {
    id: 'pm-surya-ghar',
    title: 'PM Surya Ghar: Muft Bijli Yojana',
    authority: 'Ministry of New & Renewable Energy (MNRE), Govt. of India',
    max_benefit: 'Up to ₹78,000 Direct Subsidy',
    summary:
      'Central subsidy of ₹30,000/kW up to 2 kW and ₹18,000/kW for 2–3 kW (capped at ₹78,000) for residential grid-connected rooftop solar.',
    official_url: 'https://pmsuryaghar.gov.in',
    documents: ['Latest Electricity Bill', 'Aadhaar Card', 'Property Tax / Ownership Proof'],
  },
  {
    id: 'karnataka-net-metering',
    title: 'Karnataka BESCOM / ESCOM Net-Metering Policy',
    authority: 'KERC & Karnataka DISCOMs',
    max_benefit: 'Bi-directional export bill credit',
    summary:
      'Export surplus daytime generation to the grid and offset monthly utility charges.',
    official_url: 'https://bescom.karnataka.gov.in',
    documents: ['CEIG/Safety Self-Certification', 'Grid Sync Test Report', 'PPA Agreement'],
  },
];

export const FALLBACK_STAGES = [
  { stage: 1, title: '1. Site Survey & Shadow Audit' },
  { stage: 2, title: '2. 3D Array & Structural Design' },
  { stage: 3, title: '3. Quotation & Contract Sign-off' },
  { stage: 4, title: '4. DISCOM Feasibility Application' },
  { stage: 5, title: '5. PM Surya Ghar Portal Registration' },
  { stage: 6, title: '6. Mounting Structure Fabrication' },
  { stage: 7, title: '7. Solar PV Module Installation' },
  { stage: 8, title: '8. String Inverter & ACDB/DCDB Wiring' },
  { stage: 9, title: '9. Earthing & Lightning Arrester Setup' },
  { stage: 10, title: '10. Safety & Insulation Testing' },
  { stage: 11, title: '11. DISCOM Bi-Directional Net Meter Fitment' },
  { stage: 12, title: '12. Commissioning & Grid Sync' },
  { stage: 13, title: '13. Subsidy Disbursement & Handover' },
];

export const ecosystemApi = {
  listVendors: () => apiFetch<VendorProfile[]>('/vendors', { auth: false }),
  listQuotations: () => apiFetch<QuotationItem[]>('/quotations'),
  requestQuotation: (payload: { vendor_id: string; system_kw: number; notes?: string }) =>
    apiFetch<QuotationItem>('/quotations', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  respondQuotation: (quoteId: string, payload: { quoted_total_inr: number; inverter_brand: string }) =>
    apiFetch<QuotationItem>(`/quotations/${quoteId}/respond`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  getStages: () =>
    apiFetch<Array<{ stage: number; title: string }>>('/installations/stages', { auth: false }),
  listInstallations: () => apiFetch<InstallationProject[]>('/installations'),
  updateInstallationStage: (projectId: string, payload: { current_stage: number; stage_notes?: string }) =>
    apiFetch<InstallationProject>(`/installations/${projectId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  listSchemes: () => apiFetch<SolarScheme[]>('/schemes', { auth: false }),
  checkEligibility: (payload: { property_type: string; system_kw: number; state: string }) =>
    apiFetch<{ eligible_for_pm_surya_ghar: boolean; estimated_subsidy_inr: number; notes: string }>(
      '/schemes/eligibility-check',
      {
        method: 'POST',
        auth: false,
        body: JSON.stringify(payload),
      },
    ),
  listCollectives: () => apiFetch<SolarCollective[]>('/communities'),
  createCollective: (payload: { name: string; locality: string; city: string; initial_kw: number }) =>
    apiFetch<SolarCollective>('/communities', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  joinCollective: (id: string, kw_demand: number) =>
    apiFetch<SolarCollective>(`/communities/${id}/join`, {
      method: 'POST',
      body: JSON.stringify({ kw_demand }),
    }),
  getAdminOverview: () =>
    apiFetch<{
      total_users: number;
      verified_experts: number;
      verified_vendors: number;
      ev_chargers: number;
      ev_bookings: number;
      consultations: number;
    }>('/admin/overview'),
};

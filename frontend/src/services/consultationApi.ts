import { apiFetch } from './apiClient';
import type {
  AvailabilitySlot,
  ConsultationBooking,
  ExpertProfile,
} from '../types/consultation';

export const FALLBACK_EXPERTS: ExpertProfile[] = [
  {
    id: 'demo-expert-1',
    user_id: 'demo-u-1',
    full_name: 'Dr. Vikram Rao',
    headline: 'Senior Grid-Tie & Net-Metering Engineer (11 yrs)',
    bio: 'Specialized in BESCOM/CESC net-metering approvals, PM Surya Ghar subsidy compliance, and shadow-free 3D array design.',
    specialty: 'Residential Net-Metering & 3D Design',
    experience_years: 11,
    languages: ['English', 'Kannada', 'Hindi'],
    city: 'Mysuru',
    state: 'Karnataka',
    consultation_fee_inr: 499,
    availability_slots: [
      { day: 'Mon-Fri', start_time: '10:00', end_time: '13:00' },
      { day: 'Sat', start_time: '11:00', end_time: '16:00' },
    ],
    rating_avg: 4.9,
    review_count: 24,
    is_verified: true,
  },
  {
    id: 'demo-expert-2',
    user_id: 'demo-u-2',
    full_name: 'Ananya Hegde',
    headline: 'Hybrid Inverter & EV Solar Integration Specialist',
    bio: 'Designs solar + lithium battery + home EV charger systems for urban villas and apartments.',
    specialty: 'Hybrid Solar + EV Charger Sizing',
    experience_years: 8,
    languages: ['English', 'Kannada', 'Tamil'],
    city: 'Bengaluru',
    state: 'Karnataka',
    consultation_fee_inr: 599,
    availability_slots: [{ day: 'Tue-Sat', start_time: '14:00', end_time: '18:30' }],
    rating_avg: 4.8,
    review_count: 18,
    is_verified: true,
  },
  {
    id: 'demo-expert-3',
    user_id: 'demo-u-3',
    full_name: 'Rohan Deshmukh',
    headline: 'Commercial Rooftop & Quotation Auditor',
    bio: 'Helps homeowners and housing societies audit EPC vendor quotations, inverter warranties, and mounting structures.',
    specialty: 'Quotation Audit & Commercial Solar',
    experience_years: 9,
    languages: ['English', 'Marathi', 'Hindi'],
    city: 'Pune',
    state: 'Maharashtra',
    consultation_fee_inr: 650,
    availability_slots: [{ day: 'Mon-Fri', start_time: '16:00', end_time: '19:30' }],
    rating_avg: 4.7,
    review_count: 15,
    is_verified: true,
  },
];

export const consultationApi = {
  listExperts: (params?: { city?: string; specialty?: string; max_fee?: number }) => {
    const query = new URLSearchParams();
    if (params?.city) query.set('city', params.city);
    if (params?.specialty) query.set('specialty', params.specialty);
    if (params?.max_fee !== undefined) query.set('max_fee', String(params.max_fee));
    const qs = query.toString();
    return apiFetch<ExpertProfile[]>(`/experts${qs ? `?${qs}` : ''}`, { auth: false });
  },

  getMyExpertProfile: () => apiFetch<ExpertProfile>('/experts/me'),

  updateMyExpertProfile: (payload: {
    headline: string;
    bio: string;
    specialty: string;
    experience_years: number;
    languages: string[];
    consultation_fee_inr: number;
    availability_slots: AvailabilitySlot[];
  }) =>
    apiFetch<ExpertProfile>('/experts/me', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  bookConsultation: (payload: {
    expert_id: string;
    scheduled_date: string;
    scheduled_slot: string;
    topic: string;
    notes?: string;
  }) =>
    apiFetch<ConsultationBooking>('/consultations', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  listMyConsultations: () => apiFetch<ConsultationBooking[]>('/consultations'),

  updateConsultationStatus: (
    bookingId: string,
    payload: { status: 'confirmed' | 'completed' | 'cancelled'; expert_summary?: string },
  ) =>
    apiFetch<ConsultationBooking>(`/consultations/${bookingId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  reviewConsultation: (
    bookingId: string,
    payload: { rating: number; review_comment?: string },
  ) =>
    apiFetch<ConsultationBooking>(`/consultations/${bookingId}/review`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};

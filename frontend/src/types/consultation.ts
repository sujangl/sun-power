export interface AvailabilitySlot {
  day: string;
  start_time: string;
  end_time: string;
}

export interface ExpertProfile {
  id: string;
  user_id: string;
  full_name: string;
  headline: string;
  bio: string;
  specialty: string;
  experience_years: number;
  languages: string[];
  city: string;
  state: string;
  consultation_fee_inr: number;
  availability_slots: AvailabilitySlot[];
  rating_avg: number;
  review_count: number;
  is_verified: boolean;
}

export interface ConsultationBooking {
  id: string;
  customer_id: string;
  customer_name: string;
  expert_id: string;
  expert_name: string;
  expert_specialty: string;
  property_id: string | null;
  scheduled_date: string;
  scheduled_slot: string;
  topic: string;
  notes: string | null;
  status: 'requested' | 'confirmed' | 'completed' | 'cancelled';
  meeting_link: string;
  expert_summary: string | null;
  rating: number | null;
  review_comment: string | null;
  created_at: string;
}

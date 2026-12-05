import { apiFetch } from './apiClient';
import type {
  SolarCalculationHistoryItem,
  SolarCalculationInput,
  SolarCalculationResult,
  SolarStateProfile,
  UsageBillResult,
} from '../types/solar';

export const DEFAULT_PROFILES: SolarStateProfile[] = [
  {
    state: 'Karnataka',
    specific_yield_kwh_per_kw_day: 4.35,
    default_tariff_inr_per_kwh: 7.65,
    export_tariff_inr_per_kwh: 3.82,
    discoms: ['BESCOM', 'HESCOM', 'MESCOM', 'GESCOM', 'CESC Mysuru'],
  },
  {
    state: 'Maharashtra',
    specific_yield_kwh_per_kw_day: 4.4,
    default_tariff_inr_per_kwh: 8.4,
    export_tariff_inr_per_kwh: 3.45,
    discoms: ['MSEDCL', 'Tata Power', 'Adani Electricity', 'BEST'],
  },
  {
    state: 'Tamil Nadu',
    specific_yield_kwh_per_kw_day: 4.5,
    default_tariff_inr_per_kwh: 6.95,
    export_tariff_inr_per_kwh: 3.1,
    discoms: ['TANGEDCO'],
  },
  {
    state: 'Delhi',
    specific_yield_kwh_per_kw_day: 4.15,
    default_tariff_inr_per_kwh: 7.75,
    export_tariff_inr_per_kwh: 4.0,
    discoms: ['BSES Rajdhani', 'BSES Yamuna', 'TPDDL'],
  },
  {
    state: 'Gujarat',
    specific_yield_kwh_per_kw_day: 4.65,
    default_tariff_inr_per_kwh: 6.45,
    export_tariff_inr_per_kwh: 2.85,
    discoms: ['DGVCL', 'MGVCL', 'PGVCL', 'UGVCL', 'Torrent Power'],
  },
];

export const solarApi = {
  getProfiles: () =>
    apiFetch<SolarStateProfile[]>('/solar-calculations/profiles', { auth: false }),

  calculate: (payload: SolarCalculationInput) =>
    apiFetch<SolarCalculationResult>('/solar-calculations/calculate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getHistory: () => apiFetch<SolarCalculationHistoryItem[]>('/solar-calculations/history'),

  simulateUsageBill: (payload: {
    customer_name: string;
    state: string;
    discom: string;
    sanctioned_load_kw: number;
    solar_capacity_kw: number;
    total_consumption_kwh: number;
    tariff_inr_per_kwh?: number;
  }) =>
    apiFetch<UsageBillResult>('/solar-calculations/usage-bill', {
      method: 'POST',
      auth: false,
      body: JSON.stringify(payload),
    }),
};

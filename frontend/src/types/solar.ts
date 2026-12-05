export interface SolarStateProfile {
  state: string;
  specific_yield_kwh_per_kw_day: number;
  default_tariff_inr_per_kwh: number;
  export_tariff_inr_per_kwh: number;
  discoms: string[];
}

export interface SolarCalculationInput {
  state: string;
  discom?: string;
  property_type: 'residential' | 'commercial';
  system_type: 'on_grid' | 'hybrid' | 'off_grid';
  monthly_bill_inr: number;
  roof_area_sqft: number;
  shading_level: 'none' | 'light' | 'moderate';
  panel_wattage_wp: number;
  tariff_override_inr?: number;
  system_size_override_kw?: number;
  self_consumption_ratio: number;
  save?: boolean;
}

export interface YearlyProjectionPoint {
  year: number;
  generation_kwh: number;
  annual_savings_inr: number;
  cumulative_savings_inr: number;
  net_cashflow_inr: number;
}

export interface SolarCalculationResult {
  calculation_id?: string | null;
  inputs: {
    state: string;
    discom: string;
    property_type: string;
    system_type: string;
    monthly_bill_inr: number;
    roof_area_sqft: number;
    shading_level: string;
    panel_wattage_wp: number;
    tariff_inr_per_kwh: number;
    export_tariff_inr_per_kwh: number;
  };
  sizing: {
    monthly_consumption_kwh: number;
    max_roof_capacity_kw: number;
    recommended_kw: number;
    panel_count: number;
    required_area_sqft: number;
    specific_yield_kwh_per_kw_day: number;
  };
  financials: {
    gross_cost_inr: number;
    subsidy_inr: number;
    net_cost_inr: number;
    year1_generation_kwh: number;
    year1_net_savings_inr: number;
    estimated_monthly_savings_inr: number;
    payback_years: number;
    total_25yr_savings_inr: number;
    net_25yr_profit_inr: number;
    roi_25yr_pct: number;
  };
  environmental: {
    total_25yr_generation_kwh: number;
    co2_offset_tonnes: number;
    trees_equivalent: number;
  };
  yearly_projection: YearlyProjectionPoint[];
  disclaimer: string;
}

export interface SolarCalculationHistoryItem {
  id: string;
  state: string;
  discom: string;
  property_type: string;
  system_type: string;
  monthly_bill_inr: number;
  roof_area_sqft: number;
  recommended_kw: number;
  net_cost_inr: number;
  year1_net_savings_inr: number;
  payback_years: number;
  total_25yr_savings_inr: number;
  result_payload: SolarCalculationResult;
  created_at: string;
}

export interface UsageBillResult {
  customer_name: string;
  state: string;
  discom: string;
  energy_summary: {
    total_consumption_kwh: number;
    solar_generation_kwh: number;
    self_consumed_kwh: number;
    grid_import_kwh: number;
    grid_export_kwh: number;
  };
  without_solar: {
    fixed_charges_inr: number;
    energy_charges_inr: number;
    electricity_duty_inr: number;
    total_bill_inr: number;
  };
  with_solar: {
    fixed_charges_inr: number;
    energy_charges_inr: number;
    electricity_duty_inr: number;
    export_credit_inr: number;
    net_payable_inr: number;
    carry_forward_credit_inr: number;
  };
  monthly_savings_inr: number;
  disclaimer: string;
}

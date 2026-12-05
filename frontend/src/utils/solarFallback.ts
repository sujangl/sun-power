import { DEFAULT_PROFILES } from '../services/solarApi';
import type { SolarCalculationInput, SolarCalculationResult, UsageBillResult } from '../types/solar';

const SHADING = { none: 1.0, light: 0.9, moderate: 0.78 };
const COST_KW = { on_grid: 55000, hybrid: 78000, off_grid: 86000 };

export function computeLocalSolarFallback(input: SolarCalculationInput): SolarCalculationResult {
  const profile =
    DEFAULT_PROFILES.find((p) => p.state === input.state) ?? DEFAULT_PROFILES[0];
  const baseTariff = input.tariff_override_inr || profile.default_tariff_inr_per_kwh;
  const exportTariff = profile.export_tariff_inr_per_kwh;
  const yieldDay = profile.specific_yield_kwh_per_kw_day;
  const shadeFactor = SHADING[input.shading_level] ?? 1.0;

  const monthlyKwh = Math.round((input.monthly_bill_inr / baseTariff) * 100) / 100;
  const maxRoofKw = Math.max(0.5, Math.round((input.roof_area_sqft / 100) * 100) / 100);
  const demandKw = monthlyKwh / Math.max(1, yieldDay * shadeFactor * 30);

  const targetKw =
    input.system_size_override_kw && input.system_size_override_kw > 0
      ? Math.min(maxRoofKw, input.system_size_override_kw)
      : Math.max(1, Math.min(maxRoofKw, demandKw));

  const panelCount = Math.max(1, Math.round((targetKw * 1000) / input.panel_wattage_wp));
  const installedKw = Math.round(((panelCount * input.panel_wattage_wp) / 1000) * 100) / 100;
  const grossCost = Math.round(installedKw * COST_KW[input.system_type]);

  let subsidy = 0;
  if (input.property_type === 'residential' && input.system_type !== 'off_grid') {
    subsidy =
      installedKw <= 2
        ? Math.round(installedKw * 30000)
        : installedKw <= 3
          ? Math.round(60000 + (installedKw - 2) * 18000)
          : 78000;
  }
  const netCost = Math.max(0, grossCost - subsidy);
  const y1Gen = Math.round(installedKw * yieldDay * shadeFactor * 365);
  const selfRatio = input.system_type === 'off_grid' ? 1 : input.self_consumption_ratio;
  const blended = selfRatio * baseTariff + (1 - selfRatio) * exportTariff;
  const y1Om = Math.round(installedKw * 1200);
  const y1Savings = Math.max(0, Math.round(y1Gen * blended - y1Om));

  const projection = [];
  let cumulative = 0;
  let payback: number | null = null;
  let totalKwh = 0;

  for (let year = 1; year <= 25; year += 1) {
    const gen = Math.round(y1Gen * Math.pow(1 - 0.006, year - 1));
    const om = Math.round(y1Om * Math.pow(1.03, year - 1));
    const net = Math.max(0, Math.round(gen * blended * Math.pow(1.045, year - 1) - om));
    const prev = cumulative;
    cumulative += net;
    totalKwh += gen;
    if (payback === null && netCost > 0 && cumulative >= netCost) {
      payback = Math.round((year - 1 + (netCost - prev) / Math.max(1, net)) * 100) / 100;
    }
    projection.push({
      year,
      generation_kwh: gen,
      annual_savings_inr: net,
      cumulative_savings_inr: cumulative,
      net_cashflow_inr: cumulative - netCost,
    });
  }

  const net25Profit = cumulative - netCost;
  return {
    calculation_id: null,
    inputs: {
      state: input.state,
      discom: input.discom || profile.discoms[0],
      property_type: input.property_type,
      system_type: input.system_type,
      monthly_bill_inr: input.monthly_bill_inr,
      roof_area_sqft: input.roof_area_sqft,
      shading_level: input.shading_level,
      panel_wattage_wp: input.panel_wattage_wp,
      tariff_inr_per_kwh: baseTariff,
      export_tariff_inr_per_kwh: exportTariff,
    },
    sizing: {
      monthly_consumption_kwh: monthlyKwh,
      max_roof_capacity_kw: maxRoofKw,
      recommended_kw: installedKw,
      panel_count: panelCount,
      required_area_sqft: Math.round(installedKw * 95),
      specific_yield_kwh_per_kw_day: yieldDay,
    },
    financials: {
      gross_cost_inr: grossCost,
      subsidy_inr: subsidy,
      net_cost_inr: netCost,
      year1_generation_kwh: y1Gen,
      year1_net_savings_inr: y1Savings,
      estimated_monthly_savings_inr: Math.round(y1Savings / 12),
      payback_years: payback ?? 25,
      total_25yr_savings_inr: cumulative,
      net_25yr_profit_inr: net25Profit,
      roi_25yr_pct: netCost > 0 ? Math.round((net25Profit / netCost) * 1000) / 10 : 0,
    },
    environmental: {
      total_25yr_generation_kwh: totalKwh,
      co2_offset_tonnes: Math.round(((totalKwh * 0.82) / 1000) * 100) / 100,
      trees_equivalent: Math.max(1, Math.round(((totalKwh * 0.82) / 1000) * 45)),
    },
    yearly_projection: projection,
    disclaimer: 'Indicative engineering projection based on regional tariff & solar irradiance benchmarks.',
  };
}

export function computeLocalBillFallback(
  name: string,
  state: string,
  discom: string,
  solarKw: number,
  consumptionKwh: number,
  tariff: number,
): UsageBillResult {
  const profile = DEFAULT_PROFILES.find((p) => p.state === state) ?? DEFAULT_PROFILES[0];
  const gen = Math.round(solarKw * profile.specific_yield_kwh_per_kw_day * 30);
  const exp = Math.round(gen * 0.35);
  const selfConsumed = Math.max(0, gen - exp);
  const gridImport = Math.max(0, consumptionKwh - selfConsumed);
  const fixed = 460;
  const beforeEnergy = Math.round(consumptionKwh * tariff * 0.96);
  const beforeDuty = Math.round(beforeEnergy * 0.09);
  const beforeTotal = beforeEnergy + fixed + beforeDuty;
  const afterEnergy = Math.round(gridImport * tariff * 0.9);
  const afterDuty = Math.round(afterEnergy * 0.09);
  const exportCredit = Math.round(exp * profile.export_tariff_inr_per_kwh);
  const rawAfter = afterEnergy + fixed + afterDuty - exportCredit;
  const netPayable = Math.max(fixed, rawAfter);
  return {
    customer_name: name,
    state,
    discom,
    energy_summary: {
      total_consumption_kwh: consumptionKwh,
      solar_generation_kwh: gen,
      self_consumed_kwh: selfConsumed,
      grid_import_kwh: gridImport,
      grid_export_kwh: exp,
    },
    without_solar: {
      fixed_charges_inr: fixed,
      energy_charges_inr: beforeEnergy,
      electricity_duty_inr: beforeDuty,
      total_bill_inr: beforeTotal,
    },
    with_solar: {
      fixed_charges_inr: fixed,
      energy_charges_inr: afterEnergy,
      electricity_duty_inr: afterDuty,
      export_credit_inr: exportCredit,
      net_payable_inr: netPayable,
      carry_forward_credit_inr: Math.max(0, fixed - rawAfter),
    },
    monthly_savings_inr: Math.max(0, beforeTotal - netPayable),
    disclaimer: 'Simulated net-metering usage bill for planning purposes only.',
  };
}

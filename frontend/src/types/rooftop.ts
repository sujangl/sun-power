export type RoofType = 'flat_rcc' | 'sloped_metal' | 'tiled';

export interface RooftopMediaUploadResponse {
  url: string;
  filename: string;
  media_type: 'photo' | 'video';
}

export interface RooftopSiteMediaItem {
  id: string;
  name: string;
  url: string;
  media_type: 'photo' | 'video';
  tag: 'Main Terrace' | 'Obstruction / Shade' | 'Inverter & Meter' | 'Walkthrough Video';
  size_kb: number;
  storage: 'server' | 'local';
}

export interface PlacedPanel {
  id: string;
  x: number;
  z: number;
  rotated: boolean;
}

export interface PropertyProfile {
  id: string;
  user_id: string;
  name: string;
  property_type: 'residential' | 'commercial';
  address: string;
  city: string;
  state: string;
  latitude: number;
  longitude: number;
  roof_length_m: number;
  roof_width_m: number;
  roof_type: RoofType;
  parapet_height_m: number;
  shading_notes: string | null;
  usable_area_sqft: number;
  suitability_score: number;
  created_at: string;
}

export interface SolarDesign {
  id: string;
  user_id: string;
  property_id: string | null;
  title: string;
  roof_length_m: number;
  roof_width_m: number;
  roof_type: RoofType;
  panel_wattage_wp: number;
  tilt_deg: number;
  azimuth_deg: number;
  sun_hour: number;
  obstruction_x: number;
  obstruction_z: number;
  obstruction_height_m: number;
  panels: PlacedPanel[];
  panel_count: number;
  system_kw: number;
  annual_yield_kwh: number;
  shading_loss_pct: number;
  created_at: string;
}

import { apiFetch } from './apiClient';
import type {
  PlacedPanel,
  PropertyProfile,
  RoofType,
  RooftopMediaUploadResponse,
  SolarDesign,
} from '../types/rooftop';

export const rooftopApi = {
  listProperties: () => apiFetch<PropertyProfile[]>('/properties'),

  createProperty: (payload: {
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
    shading_notes?: string;
  }) =>
    apiFetch<PropertyProfile>('/properties', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  listDesigns: () => apiFetch<SolarDesign[]>('/solar-designs'),

  createDesign: (payload: {
    title: string;
    property_id?: string | null;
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
    shading_loss_pct: number;
  }) =>
    apiFetch<SolarDesign>('/solar-designs', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteDesign: (designId: string) =>
    apiFetch<void>(`/solar-designs/${designId}`, { method: 'DELETE' }),

  uploadMedia: (file: File) => {
    const form = new FormData();
    form.append('file', file);
    return apiFetch<RooftopMediaUploadResponse>('/rooftop/uploads', {
      method: 'POST',
      body: form,
    });
  },
};

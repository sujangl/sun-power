import type { PlacedPanel } from '../types/rooftop';

export const PANEL_WIDTH_M = 1.13;
export const PANEL_HEIGHT_M = 2.27;
export const OBSTRUCTION_HALF_SIZE_M = 0.85;
export const PARAPET_SETBACK_M = 0.55;

export function getPanelFootprint(rotated: boolean): { w: number; d: number } {
  return rotated
    ? { w: PANEL_HEIGHT_M, d: PANEL_WIDTH_M }
    : { w: PANEL_WIDTH_M, d: PANEL_HEIGHT_M };
}

export function canPlacePanel(
  candidate: Omit<PlacedPanel, 'id'>,
  existingPanels: PlacedPanel[],
  roofLengthM: number,
  roofWidthM: number,
  obstructionX: number,
  obstructionZ: number,
  obstructionHeightM: number,
  ignorePanelId?: string,
): { valid: boolean; reason?: string } {
  const { w, d } = getPanelFootprint(candidate.rotated);
  const halfW = w / 2;
  const halfD = d / 2;

  const limitX = roofLengthM / 2 - PARAPET_SETBACK_M;
  const limitZ = roofWidthM / 2 - PARAPET_SETBACK_M;

  if (Math.abs(candidate.x) + halfW > limitX || Math.abs(candidate.z) + halfD > limitZ) {
    return { valid: false, reason: 'Outside safe roof parapet setback' };
  }

  if (obstructionHeightM > 0.2) {
    const obsMargin = 0.3;
    const overlapObsX =
      Math.abs(candidate.x - obstructionX) < halfW + OBSTRUCTION_HALF_SIZE_M + obsMargin;
    const overlapObsZ =
      Math.abs(candidate.z - obstructionZ) < halfD + OBSTRUCTION_HALF_SIZE_M + obsMargin;
    if (overlapObsX && overlapObsZ) {
      return { valid: false, reason: 'Overlaps roof water tank / obstruction' };
    }
  }

  const gap = 0.14;
  for (const p of existingPanels) {
    if (ignorePanelId && p.id === ignorePanelId) continue;
    const pf = getPanelFootprint(p.rotated);
    const overlapX = Math.abs(candidate.x - p.x) < halfW + pf.w / 2 + gap;
    const overlapZ = Math.abs(candidate.z - p.z) < halfD + pf.d / 2 + gap;
    if (overlapX && overlapZ) {
      return { valid: false, reason: 'Overlaps an existing solar panel' };
    }
  }

  return { valid: true };
}

export function autoFillOptimalPanels(
  roofLengthM: number,
  roofWidthM: number,
  obstructionX: number,
  obstructionZ: number,
  obstructionHeightM: number,
): PlacedPanel[] {
  const panels: PlacedPanel[] = [];
  const stepX = PANEL_WIDTH_M + 0.22;
  const stepZ = PANEL_HEIGHT_M + 0.45;

  const startX = -(roofLengthM / 2) + PARAPET_SETBACK_M + PANEL_WIDTH_M / 2;
  const endX = roofLengthM / 2 - PARAPET_SETBACK_M - PANEL_WIDTH_M / 2;
  const startZ = -(roofWidthM / 2) + PARAPET_SETBACK_M + PANEL_HEIGHT_M / 2;
  const endZ = roofWidthM / 2 - PARAPET_SETBACK_M - PANEL_HEIGHT_M / 2;

  let idx = 1;
  for (let z = startZ; z <= endZ + 0.01; z += stepZ) {
    for (let x = startX; x <= endX + 0.01; x += stepX) {
      const roundedX = Number(x.toFixed(2));
      const roundedZ = Number(z.toFixed(2));
      const check = canPlacePanel(
        { x: roundedX, z: roundedZ, rotated: false },
        panels,
        roofLengthM,
        roofWidthM,
        obstructionX,
        obstructionZ,
        obstructionHeightM,
      );
      if (check.valid) {
        panels.push({
          id: `panel-${idx}`,
          x: roundedX,
          z: roundedZ,
          rotated: false,
        });
        idx += 1;
      }
    }
  }
  return panels;
}

export function computeSunVector(sunHour: number): [number, number, number] {
  const clamped = Math.max(6, Math.min(18, sunHour));
  const normalized = (clamped - 6) / 12; // 0 at 6am, 0.5 at noon, 1 at 6pm
  const angle = normalized * Math.PI;
  const x = -Math.cos(angle) * 18;
  const y = Math.max(2.5, Math.sin(angle) * 18);
  const z = 7;
  return [x, y, z];
}

export function estimateShadingLossPct(
  panels: PlacedPanel[],
  obstructionX: number,
  obstructionZ: number,
  obstructionHeightM: number,
  sunHour: number,
): number {
  if (panels.length === 0 || obstructionHeightM <= 0.2) return 0;
  const [sx, sy, sz] = computeSunVector(sunHour);
  const shadowDirX = -sx / Math.max(2.5, sy);
  const shadowDirZ = -sz / Math.max(2.5, sy);
  const shadowLen = obstructionHeightM * Math.hypot(shadowDirX, shadowDirZ);

  const shadowCenterX = obstructionX + (shadowDirX * obstructionHeightM) * 0.65;
  const shadowCenterZ = obstructionZ + (shadowDirZ * obstructionHeightM) * 0.65;
  const shadowRadius = Math.max(1.1, Math.min(4.8, shadowLen * 0.55));

  let shadedPanels = 0;
  for (const panel of panels) {
    const dist = Math.hypot(panel.x - shadowCenterX, panel.z - shadowCenterZ);
    if (dist < shadowRadius) {
      shadedPanels += 1;
    }
  }

  const rawPct = (shadedPanels / panels.length) * 28.0 + (obstructionHeightM > 2.5 ? 2.0 : 0);
  return Number(Math.min(45, rawPct).toFixed(1));
}

export interface LatLngPoint {
  lat: number;
  lng: number;
}

export function haversineKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  const km = 2 * R * Math.asin(Math.sqrt(a));
  return Number(km.toFixed(2));
}

export function estimateDriveMinutes(distanceKm: number, avgKmh = 28): number {
  return Math.max(2, Math.round((distanceKm / avgKmh) * 60));
}

export function buildGoogleMapsDirectionsUrl(
  destLat: number,
  destLng: number,
  originCoords?: LatLngPoint | null,
): string {
  const params = new URLSearchParams({
    api: '1',
    destination: `${destLat},${destLng}`,
    travelmode: 'driving',
  });
  if (originCoords) {
    params.set('origin', `${originCoords.lat},${originCoords.lng}`);
  }
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

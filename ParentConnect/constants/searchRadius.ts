export const MIN_SEARCH_RADIUS_M = 1000;
export const MAX_SEARCH_RADIUS_M = 50000;
export const DEFAULT_SEARCH_RADIUS_M = 10000;

export const radiusToKm = (meters: number) => Math.round(meters / 1000);
export const kmToRadius = (km: number) => Math.round(km) * 1000;

export const clampRadius = (meters: number) =>
  Math.min(MAX_SEARCH_RADIUS_M, Math.max(MIN_SEARCH_RADIUS_M, meters));

/** Map viewport that fits a search radius circle. */
export function regionForRadius(lat: number, lng: number, radiusMeters: number) {
  const latDelta = (radiusMeters / 111_320) * 2.8;
  const lngDelta = latDelta / Math.max(Math.cos((lat * Math.PI) / 180), 0.2);
  return {
    latitude: lat,
    longitude: lng,
    latitudeDelta: latDelta,
    longitudeDelta: lngDelta,
  };
}

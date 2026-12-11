import type { Parcel } from '../../types';
export const normalizeTracking = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '');
export function potentialDuplicate(parcels: Parcel[], courier: string, tracking: string): Parcel | undefined {
  const key = normalizeTracking(tracking);
  if (!key) return undefined;
  return parcels.find(p => p.courier.toUpperCase() === courier.toUpperCase() && normalizeTracking(p.trackingNumber) === key);
}

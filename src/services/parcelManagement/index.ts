import type { ExtractedLabelFields, Parcel, Resident } from '../../types';
export const normalizeTracking = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '');
export function potentialDuplicate(parcels: Parcel[], courier: string, tracking: string): Parcel | undefined {
  const key = normalizeTracking(tracking);
  if (!key) return undefined;
  return parcels.find(p => p.courier.toUpperCase() === courier.toUpperCase() && normalizeTracking(p.trackingNumber) === key);
}

export function prepareParcelConfirmation(
  fields: ExtractedLabelFields,
  original: ExtractedLabelFields,
  resident: Resident,
  defaultResidentId: string,
  source: NonNullable<Parcel['ocrSource']>
) {
  const residentOverridden = resident.id !== defaultResidentId;
  const corrected = {
    ...fields,
    recipientName: residentOverridden ? resident.fullName : fields.recipientName || resident.fullName,
    unit: residentOverridden ? resident.unit : fields.unit || resident.unit
  };
  const manualCorrection = source === 'manual' || residentOverridden
    || (Object.keys(corrected) as (keyof ExtractedLabelFields)[]).some(key => key !== 'warnings' && corrected[key] !== original[key]);
  return { corrected, manualCorrection };
}

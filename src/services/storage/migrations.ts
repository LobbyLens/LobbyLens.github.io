import type { ApplicationSettings, Resident } from '../../types';
import { demoResidents, venkataAathee } from '../../data/residents';

export function addUnit11(settings: ApplicationSettings): ApplicationSettings {
  return settings.validUnits.includes('11') ? settings : { ...settings, validUnits: ['11', ...settings.validUnits] };
}

export function addVenkataAathee(residents: Resident[]): Resident[] {
  const exists = residents.some(r => r.id === venkataAathee.id || (r.fullName.trim().toLowerCase() === 'venkata aathee' && r.unit === '11'));
  return exists ? residents : [...residents, venkataAathee];
}

export function applyAdelaideBuilding(settings: ApplicationSettings): ApplicationSettings {
  return {
    ...settings,
    buildingName: '525 Adelaide St W', street: '525 Adelaide St W', city: 'Toronto', province: 'ON', postalCode: 'M5V 0N7',
    validUnits: [...new Set(demoResidents.map(resident => resident.unit))]
  };
}

export function replaceResidentRoster(residents: Resident[]): Resident[] {
  const savedVenkata = residents.find(resident => resident.id === venkataAathee.id ||
    (resident.fullName.trim().toLowerCase() === 'venkata aathee' && resident.unit === '11'));
  return demoResidents.map(resident => resident.id === venkataAathee.id && savedVenkata
    ? { ...savedVenkata, active: true }
    : resident);
}

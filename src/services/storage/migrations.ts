import type { ApplicationSettings, Resident } from '../../types';
import { demoResidents } from '../../data/residents';

export function addUnit11(settings: ApplicationSettings): ApplicationSettings {
  return settings.validUnits.includes('11') ? settings : { ...settings, validUnits: ['11', ...settings.validUnits] };
}

export function applyAdelaideBuilding(settings: ApplicationSettings): ApplicationSettings {
  return {
    ...settings,
    buildingName: '525 Adelaide St W', street: '525 Adelaide St W', city: 'Toronto', province: 'ON', postalCode: 'M5V 0N7',
    validUnits: [...new Set(demoResidents.map(resident => resident.unit))]
  };
}

export function updateDefaultBuildingName(settings: ApplicationSettings): ApplicationSettings {
  return settings.buildingName === '525 Adelaide St W' ? { ...settings, buildingName: '1 Yonge Street' } : settings;
}

const seededResidents = new Map(demoResidents.map(resident => [resident.id, resident]));

export function removeDefaultResidents(residents: Resident[]): Resident[] {
  return residents.filter(resident => {
    const seeded = seededResidents.get(resident.id);
    return !seeded || resident.fullName !== seeded.fullName || resident.unit !== seeded.unit;
  });
}
